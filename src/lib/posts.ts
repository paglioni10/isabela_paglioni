// Leitura dos posts do Instagram para as telas do painel
import 'server-only'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { db, schema } from '../db'
import { linkDeLeitura } from './r2'

export type MidiaDoPost = { id: string; tipo: 'foto' | 'video'; url: string }
export type Post = typeof schema.posts.$inferSelect & { midias: MidiaDoPost[]; capa: MidiaDoPost | null }

/** Posts de uma empresa por situação, já com links (temporários) das mídias */
export async function listarPosts(
  empresaId: string,
  status: (typeof schema.POST_STATUS)[number][],
  { limite = 50, maisRecentesPrimeiro = false } = {}
): Promise<Post[]> {
  const ordem = maisRecentesPrimeiro
    ? [desc(schema.posts.publicadoEm), desc(schema.posts.atualizadoEm)]
    : [asc(schema.posts.agendadoPara), asc(schema.posts.criadoEm)]
  const posts = await db
    .select()
    .from(schema.posts)
    .where(and(eq(schema.posts.empresaId, empresaId), inArray(schema.posts.status, status)))
    .orderBy(...ordem)
    .limit(limite)
  return comMidias(posts)
}

export async function buscarPost(empresaId: string, id: string): Promise<Post | null> {
  const [post] = await db
    .select()
    .from(schema.posts)
    .where(and(eq(schema.posts.id, id), eq(schema.posts.empresaId, empresaId)))
  if (!post) return null
  return (await comMidias([post]))[0]
}

async function comMidias(posts: (typeof schema.posts.$inferSelect)[]): Promise<Post[]> {
  if (posts.length === 0) return []
  const ligacoes = await db
    .select({
      postId: schema.postMidias.postId,
      ordem: schema.postMidias.ordem,
      id: schema.midias.id,
      tipo: schema.midias.tipo,
      chave: schema.midias.chave,
    })
    .from(schema.postMidias)
    .innerJoin(schema.midias, eq(schema.midias.id, schema.postMidias.midiaId))
    .where(
      inArray(
        schema.postMidias.postId,
        posts.map((p) => p.id)
      )
    )
    .orderBy(asc(schema.postMidias.ordem))

  const capas = posts.map((p) => p.capaMidiaId).filter((x): x is string => !!x)
  const midiasCapa = capas.length
    ? await db.select().from(schema.midias).where(inArray(schema.midias.id, capas))
    : []

  const link = async (m: { id: string; tipo: 'foto' | 'video'; chave: string }) => ({ id: m.id, tipo: m.tipo, url: await linkDeLeitura(m.chave) })
  return Promise.all(
    posts.map(async (p) => {
      const capa = midiasCapa.find((m) => m.id === p.capaMidiaId)
      return {
        ...p,
        midias: await Promise.all(ligacoes.filter((l) => l.postId === p.id).map(link)),
        capa: capa ? await link(capa) : null,
      }
    })
  )
}

const FORMATOS: Record<string, string> = { reel: 'Reel', carrossel: 'Carrossel', foto: 'Foto', story: 'Story' }
export const nomeDoFormato = (f: string) => FORMATOS[f] ?? 'Post'

/** "sex., 05/12, 18:30" no horário de Brasília */
export function quando(data: Date | null) {
  if (!data) return 'Sai assim que aprovado'
  return data.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}
