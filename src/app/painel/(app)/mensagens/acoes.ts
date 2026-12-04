'use server'

// Registra que a mensagem foi mandada (ou pulada), para não aparecer de novo.
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { CHAVES_MENSAGEM, type ChaveMensagem } from '../../../../db/schema'
import { exigirUsuario } from '../../../../lib/sessao'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function registrarContato(clienteId: string, chave: ChaveMensagem, referencia: string, resultado: 'enviado' | 'pulado') {
  const usuario = await exigirUsuario()
  if (!UUID.test(clienteId) || !CHAVES_MENSAGEM.includes(chave) || !referencia || referencia.length > 64) return { ok: false as const }
  const [c] = await db
    .select({ id: schema.clientes.id })
    .from(schema.clientes)
    .where(and(eq(schema.clientes.id, clienteId), eq(schema.clientes.empresaId, usuario.empresaId)))
  if (!c) return { ok: false as const }
  await db
    .insert(schema.contatos)
    .values({ empresaId: usuario.empresaId, clienteId, chave, referencia, resultado })
    .onConflictDoUpdate({
      target: [schema.contatos.empresaId, schema.contatos.clienteId, schema.contatos.chave, schema.contatos.referencia],
      set: { resultado, criadoEm: new Date() },
    })
  revalidatePath('/painel')
  return { ok: true as const }
}

/** Desfaz (caso tenha tocado sem querer) */
export async function desfazerContato(clienteId: string, chave: ChaveMensagem, referencia: string) {
  const usuario = await exigirUsuario()
  await db
    .delete(schema.contatos)
    .where(
      and(
        eq(schema.contatos.empresaId, usuario.empresaId),
        eq(schema.contatos.clienteId, clienteId),
        eq(schema.contatos.chave, chave),
        eq(schema.contatos.referencia, referencia)
      )
    )
  revalidatePath('/painel')
  return { ok: true as const }
}
