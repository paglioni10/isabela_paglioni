// Coleta dos números do Instagram (Graph API, só leitura) para o banco.
// Roda uma vez por dia pelo cron (/api/metricas/coletar). Na primeira vez
// busca os últimos 30 dias e todos os posts; depois, só o que mudou.
import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { credentials, graph } from './instagram'
import { dataSP, hojeSP, somarDias } from './datas'

type Valor = { value: number; end_time?: string }
type Metrica = { name: string; values?: Valor[]; total_value?: { value: number; breakdowns?: { results: { dimension_values: string[]; value: number }[] }[] } }

const unix = (d: Date) => String(Math.floor(d.getTime() / 1000))

/** Números da conta num dia (janela de 00:00 a 24:00 de Brasília) */
async function numerosDoDia(userId: string, dia: string) {
  const r = await graph<{ data: Metrica[] }>(`${userId}/insights`, {
    metric: 'reach,views,profile_views,website_clicks,total_interactions',
    period: 'day',
    metric_type: 'total_value',
    since: unix(dataSP(dia)),
    until: unix(dataSP(somarDias(dia, 1))),
  })
  const v = (nome: string) => r.data.find((m) => m.name === nome)?.total_value?.value ?? null
  return { alcance: v('reach'), visualizacoes: v('views'), visitasPerfil: v('profile_views'), cliquesSite: v('website_clicks'), interacoes: v('total_interactions') }
}

/** Seguidores novos por dia (a Meta só dá os últimos 30 dias). O dia é o anterior ao "end_time". */
async function novosPorDia(userId: string) {
  const agora = new Date()
  const r = await graph<{ data: Metrica[] }>(`${userId}/insights`, {
    metric: 'follower_count',
    period: 'day',
    since: unix(new Date(agora.getTime() - 29 * 86_400_000)),
    until: unix(agora),
  })
  const mapa = new Map<string, number>()
  for (const v of r.data[0]?.values ?? []) if (v.end_time) mapa.set(somarDias(v.end_time.slice(0, 10), -1), v.value)
  return mapa
}

async function cidadesDosSeguidores(userId: string) {
  const r = await graph<{ data: Metrica[] }>(`${userId}/insights`, {
    metric: 'follower_demographics',
    period: 'lifetime',
    metric_type: 'total_value',
    breakdown: 'city',
  })
  const cidades: Record<string, number> = {}
  for (const x of r.data[0]?.total_value?.breakdowns?.[0]?.results ?? []) cidades[x.dimension_values[0]] = x.value
  return cidades
}

type Midia = {
  id: string
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM'
  media_product_type?: string
  timestamp: string
  caption?: string
  permalink?: string
  thumbnail_url?: string
  media_url?: string
  like_count?: number
  comments_count?: number
}

const formatoDe = (m: Midia) => (m.media_type === 'CAROUSEL_ALBUM' ? 'carrossel' : m.media_type === 'IMAGE' ? 'foto' : 'reel') as 'reel' | 'carrossel' | 'foto'

/** Números de um post. Posts antigos às vezes não têm alguma métrica: tenta de novo sem ela. */
async function numerosDoPost(id: string) {
  const ler = (metric: string) => graph<{ data: Metrica[] }>(`${id}/insights`, { metric })
  let r: { data: Metrica[] }
  try {
    r = await ler('reach,views,saved,shares,total_interactions')
  } catch {
    try {
      r = await ler('reach,saved,total_interactions')
    } catch {
      return {}
    }
  }
  const v = (nome: string) => r.data.find((m) => m.name === nome)?.values?.[0]?.value ?? null
  return { alcance: v('reach'), visualizacoes: v('views'), salvos: v('saved'), compartilhamentos: v('shares'), interacoes: v('total_interactions') }
}

/** Roda tarefas com no máximo N ao mesmo tempo */
async function emLotes<T>(itens: T[], n: number, fazer: (x: T) => Promise<void>) {
  const fila = [...itens]
  await Promise.all(Array.from({ length: n }, async () => {
    for (let x = fila.shift(); x !== undefined; x = fila.shift()) await fazer(x)
  }))
}

export async function coletarInstagram(empresaId: string) {
  const { userId } = credentials()
  const hoje = hojeSP()
  const ontem = somarDias(hoje, -1)

  // 1. Dias: na primeira vez, 30 dias para trás; depois, refaz os 3 últimos (a Meta ajusta os números por uns dias)
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.instagramDia).where(eq(schema.instagramDia.empresaId, empresaId))
  const quantos = total === 0 ? 30 : 3
  const dias = Array.from({ length: quantos }, (_, i) => somarDias(ontem, -i))
  const novos = await novosPorDia(userId)
  await emLotes(dias, 5, async (dia) => {
    const n = await numerosDoDia(userId, dia)
    const valores = { ...n, novosSeguidores: novos.get(dia) ?? null, coletadoEm: new Date() }
    await db
      .insert(schema.instagramDia)
      .values({ empresaId, dia, ...valores })
      .onConflictDoUpdate({ target: [schema.instagramDia.empresaId, schema.instagramDia.dia], set: valores })
  })

  // 2. Retrato de agora (total de seguidores e cidades) fica no dia de ontem, que acabou de fechar
  const perfil = await graph<{ followers_count: number }>(userId, { fields: 'followers_count' })
  const cidades = await cidadesDosSeguidores(userId).catch(() => null)
  await db
    .update(schema.instagramDia)
    .set({ seguidores: perfil.followers_count, ...(cidades ? { cidades } : {}) })
    .where(and(eq(schema.instagramDia.empresaId, empresaId), eq(schema.instagramDia.dia, ontem)))

  // 3. Posts: na primeira vez, todos; depois, os dos últimos 90 dias (os números ainda mudam)
  const [{ posts }] = await db.select({ posts: sql<number>`count(*)::int` }).from(schema.instagramPosts).where(eq(schema.instagramPosts.empresaId, empresaId))
  const limite = posts === 0 ? 0 : Date.now() - 90 * 86_400_000
  const midias: Midia[] = []
  let depois: string | undefined
  do {
    const pagina = await graph<{ data: Midia[]; paging?: { cursors?: { after?: string }; next?: string } }>(`${userId}/media`, {
      fields: 'id,media_type,media_product_type,timestamp,caption,permalink,thumbnail_url,media_url,like_count,comments_count',
      limit: '100',
      after: depois,
    })
    const recentes = pagina.data.filter((m) => new Date(m.timestamp).getTime() >= limite)
    midias.push(...recentes)
    depois = pagina.paging?.next && recentes.length === pagina.data.length ? pagina.paging.cursors?.after : undefined
  } while (depois)

  await emLotes(midias, 8, async (m) => {
    const valores = {
      formato: formatoDe(m),
      publicadoEm: new Date(m.timestamp),
      legenda: (m.caption ?? '').slice(0, 2000),
      link: m.permalink ?? null,
      miniatura: m.thumbnail_url ?? m.media_url ?? null,
      curtidas: m.like_count ?? null,
      comentarios: m.comments_count ?? null,
      ...(await numerosDoPost(m.id)),
      atualizadoEm: new Date(),
    }
    await db.insert(schema.instagramPosts).values({ id: m.id, empresaId, ...valores }).onConflictDoUpdate({ target: schema.instagramPosts.id, set: valores })
  })

  return { dias: dias.length, posts: midias.length, seguidores: perfil.followers_count }
}
