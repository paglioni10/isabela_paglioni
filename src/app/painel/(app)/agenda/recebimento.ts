'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'

const FORMAS = ['pix', 'dinheiro', 'cartao', 'transferencia', 'outro'] as const

/** Marca que a cliente pagou (ou desfaz). Dinheiro: pede a digital. */
export async function marcarRecebido(servicoId: string, forma: string | null) {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return { ok: false as const, erro: 'Confirme com a digital.' }
  const formaPagamento = forma && (FORMAS as readonly string[]).includes(forma) ? (forma as (typeof FORMAS)[number]) : null
  const feito = await db
    .update(schema.servicos)
    .set(forma === null ? { recebidoEm: null, formaPagamento: null } : { recebidoEm: new Date(), formaPagamento })
    .where(and(eq(schema.servicos.id, servicoId), eq(schema.servicos.empresaId, usuario.empresaId)))
    .returning({ id: schema.servicos.id })
  revalidatePath(`/painel/agenda/${servicoId}`)
  revalidatePath('/painel/financeiro')
  return feito.length ? { ok: true as const } : { ok: false as const, erro: 'Serviço não encontrado.' }
}
