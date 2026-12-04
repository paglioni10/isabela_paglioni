'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../../db'
import { exigirUsuario } from '../../../../../lib/sessao'

export type DadosModeloMensagem = { texto: string; ativo: boolean; diasDepois: number | null }

export async function salvarModeloMensagem(id: string, d: DadosModeloMensagem) {
  const usuario = await exigirUsuario()
  const texto = d.texto.trim()
  if (!texto) return { ok: false as const, erro: 'Escreva o texto da mensagem.' }
  if (texto.length > 2000) return { ok: false as const, erro: 'Texto muito longo.' }
  const dias = d.diasDepois === null ? null : Math.min(365, Math.max(1, Math.round(d.diasDepois)))
  await db
    .update(schema.modelosMensagem)
    .set({ texto, ativo: d.ativo, ...(d.diasDepois !== null ? { diasDepois: dias } : {}) })
    .where(and(eq(schema.modelosMensagem.id, id), eq(schema.modelosMensagem.empresaId, usuario.empresaId)))
  revalidatePath('/painel/mensagens')
  return { ok: true as const }
}

export async function salvarLinkAvaliacao(link: string) {
  const usuario = await exigirUsuario()
  const l = link.trim()
  if (l && !/^https:\/\/\S+$/.test(l)) return { ok: false as const, erro: 'Cole o link completo, começando com https://' }
  await db
    .insert(schema.ajustesMensagens)
    .values({ empresaId: usuario.empresaId, linkAvaliacao: l || null })
    .onConflictDoUpdate({ target: schema.ajustesMensagens.empresaId, set: { linkAvaliacao: l || null } })
  revalidatePath('/painel/mensagens')
  return { ok: true as const }
}
