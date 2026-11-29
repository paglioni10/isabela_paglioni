'use server'

// Ações da tela de aprovação. Só mudam posts que estão "Para aprovar" e que são
// da empresa de quem está logado.
import { and, eq, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'

type Retorno = { ok: true } | { ok: false; erro: string }

async function mudar(id: string, valores: Partial<typeof schema.posts.$inferInsert>): Promise<Retorno> {
  const usuario = await exigirUsuario()
  const r = await db
    .update(schema.posts)
    .set({ ...valores, versao: sql`${schema.posts.versao} + 1` })
    .where(and(eq(schema.posts.id, id), eq(schema.posts.empresaId, usuario.empresaId), eq(schema.posts.status, 'aguardando')))
    .returning({ id: schema.posts.id })
  revalidatePath('/painel/instagram')
  return r.length ? { ok: true } : { ok: false, erro: 'Este post mudou enquanto você olhava. A tela vai atualizar.' }
}

export async function aprovar(id: string, legenda?: string) {
  return mudar(id, {
    status: 'aprovado',
    aprovadoEm: new Date(),
    feedback: null,
    notificadoEm: null,
    lembradoEm: null,
    ...(legenda !== undefined ? { legenda: legenda.slice(0, 2200) } : {}),
  })
}

export async function pedirAjuste(id: string, pedido: string, legenda?: string) {
  const texto = pedido.trim()
  if (!texto) return { ok: false, erro: 'Escreva o que você quer mudar.' } satisfies Retorno
  // Limpa o controle de aviso: quando a equipe reenviar, a Isa é avisada de novo
  return mudar(id, {
    status: 'ajuste',
    feedback: texto.slice(0, 2000),
    notificadoEm: null,
    lembradoEm: null,
    ajusteNotificadoEm: null,
    ...(legenda !== undefined ? { legenda: legenda.slice(0, 2200) } : {}),
  })
}

export async function salvarLegenda(id: string, legenda: string) {
  return mudar(id, { legenda: legenda.slice(0, 2200) })
}
