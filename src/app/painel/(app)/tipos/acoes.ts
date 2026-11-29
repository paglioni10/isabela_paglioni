'use server'

// Tipos de serviço (mudança, closet...): nome, sugestão de retorno, ordem e se aparecem na agenda.
import { and, asc, eq, max } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'

const { tiposServico } = schema
type Retorno = { ok: true } | { ok: false; erro: string }

const retornoValido = (v: string) => {
  if (!v.trim()) return null
  const n = Number(v)
  return Number.isInteger(n) && n >= 7 && n <= 1095 ? n : undefined
}

export async function salvarTipo(id: string | null, nome: string, retorno: string): Promise<Retorno> {
  const { empresaId } = await exigirUsuario()
  const limpo = nome.trim().slice(0, 60)
  if (limpo.length < 2) return { ok: false, erro: 'Escreva o nome do tipo de serviço.' }
  const retornoDias = retornoValido(retorno)
  if (retornoDias === undefined) return { ok: false, erro: 'Retorno: um número de dias entre 7 e 1095 (ou vazio).' }

  if (!id) {
    const [{ ultima }] = await db.select({ ultima: max(tiposServico.ordem) }).from(tiposServico).where(eq(tiposServico.empresaId, empresaId))
    await db.insert(tiposServico).values({ empresaId, nome: limpo, retornoDias, ordem: (ultima ?? 0) + 1 })
  } else {
    await db
      .update(tiposServico)
      .set({ nome: limpo, retornoDias })
      .where(and(eq(tiposServico.id, id), eq(tiposServico.empresaId, empresaId)))
  }
  revalidatePath('/painel/tipos')
  return { ok: true }
}

/** Esconder da agenda (não apaga: serviços antigos continuam com o tipo) */
export async function alternarTipo(id: string, ativo: boolean): Promise<Retorno> {
  const { empresaId } = await exigirUsuario()
  await db
    .update(tiposServico)
    .set({ ativo })
    .where(and(eq(tiposServico.id, id), eq(tiposServico.empresaId, empresaId)))
  revalidatePath('/painel/tipos')
  return { ok: true }
}

/** Sobe ou desce na lista (é a ordem do formulário da agenda) */
export async function moverTipo(id: string, direcao: -1 | 1): Promise<Retorno> {
  const { empresaId } = await exigirUsuario()
  const lista = await db
    .select({ id: tiposServico.id })
    .from(tiposServico)
    .where(eq(tiposServico.empresaId, empresaId))
    .orderBy(asc(tiposServico.ordem), asc(tiposServico.nome))
  const i = lista.findIndex((t) => t.id === id)
  const j = i + direcao
  if (i < 0 || j < 0 || j >= lista.length) return { ok: true }
  ;[lista[i], lista[j]] = [lista[j], lista[i]]
  for (const [ordem, t] of lista.entries()) {
    await db.update(tiposServico).set({ ordem: ordem + 1 }).where(eq(tiposServico.id, t.id))
  }
  revalidatePath('/painel/tipos')
  return { ok: true }
}
