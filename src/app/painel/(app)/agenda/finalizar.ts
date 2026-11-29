'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'

/** Marca o serviço como feito. Depois disso o app oferece enviar as fotos. */
export async function finalizarServico(id: string) {
  const { empresaId } = await exigirUsuario()
  const feito = await db
    .update(schema.servicos)
    .set({ status: 'finalizado', finalizadoEm: new Date() })
    .where(and(eq(schema.servicos.id, id), eq(schema.servicos.empresaId, empresaId), eq(schema.servicos.status, 'marcado')))
    .returning({ id: schema.servicos.id })
  revalidatePath('/painel/agenda')
  revalidatePath('/painel')
  return feito.length ? { ok: true as const } : { ok: false as const, erro: 'Este serviço não está marcado.' }
}

/** Desfaz (finalizou sem querer) */
export async function reabrirServico(id: string) {
  const { empresaId } = await exigirUsuario()
  const feito = await db
    .update(schema.servicos)
    .set({ status: 'marcado', finalizadoEm: null })
    .where(and(eq(schema.servicos.id, id), eq(schema.servicos.empresaId, empresaId), eq(schema.servicos.status, 'finalizado')))
    .returning({ id: schema.servicos.id })
  revalidatePath('/painel/agenda')
  return feito.length ? { ok: true as const } : { ok: false as const, erro: 'Este serviço não está finalizado.' }
}
