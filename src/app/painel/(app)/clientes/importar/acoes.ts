'use server'

import { and, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../../db'
import { exigirUsuario } from '../../../../../lib/sessao'
import { normalizar, telefoneDigitos } from '../../../../../lib/clientes'

export type ContatoEscolhido = {
  nome: string
  telefone: string | null
  aniversarioDia: number | null
  aniversarioMes: number | null
  anoNascimento: number | null
  email: string | null
}

const inteiroEntre = (n: unknown, min: number, max: number) => (Number.isInteger(n) && (n as number) >= min && (n as number) <= max ? (n as number) : null)

/** Cadastra os contatos que a Isa marcou como clientes. Pula quem já tem o mesmo telefone. */
export async function importarClientes(lista: ContatoEscolhido[]) {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return { ok: false as const, erro: 'Confirme com a digital de novo para importar.' }
  if (!Array.isArray(lista) || lista.length === 0) return { ok: false as const, erro: 'Nenhum contato escolhido.' }
  if (lista.length > 2000) return { ok: false as const, erro: 'Contatos demais de uma vez (máximo de 2.000).' }

  const limpos = lista
    .map((c) => ({
      nome: String(c.nome ?? '').trim().slice(0, 120),
      telefone: telefoneDigitos(c.telefone),
      aniversarioDia: inteiroEntre(c.aniversarioDia, 1, 31),
      aniversarioMes: inteiroEntre(c.aniversarioMes, 1, 12),
      anoNascimento: inteiroEntre(c.anoNascimento, 1900, new Date().getFullYear()),
      email: c.email ? String(c.email).trim().slice(0, 120) : null,
    }))
    .filter((c) => c.nome.length >= 2)

  // Quem já está cadastrado (mesmo telefone) não entra de novo
  const telefones = limpos.map((c) => c.telefone).filter((t): t is string => !!t)
  const existentes = telefones.length
    ? new Set(
        (
          await db
            .select({ telefone: schema.clientes.telefone })
            .from(schema.clientes)
            .where(and(eq(schema.clientes.empresaId, usuario.empresaId), inArray(schema.clientes.telefone, telefones)))
        ).map((c) => c.telefone)
      )
    : new Set()
  const vistos = new Set<string>()
  const novos = limpos.filter((c) => {
    if (!c.telefone) return true
    if (existentes.has(c.telefone) || vistos.has(c.telefone)) return false
    vistos.add(c.telefone)
    return true
  })

  for (let i = 0; i < novos.length; i += 200) {
    await db.insert(schema.clientes).values(
      novos.slice(i, i + 200).map((c) => ({
        empresaId: usuario.empresaId,
        ...c,
        nomeBusca: normalizar(c.nome),
        // Quem já tinha só o aniversário sem o dia certo fica sem
        ...(c.aniversarioDia && c.aniversarioMes ? {} : { aniversarioDia: null, aniversarioMes: null }),
      }))
    )
  }
  revalidatePath('/painel/clientes')
  return { ok: true as const, criadas: novos.length, repetidas: limpos.length - novos.length }
}
