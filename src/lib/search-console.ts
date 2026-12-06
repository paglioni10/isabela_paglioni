// Coleta das buscas no Google (Search Console, só leitura) para o banco.
// Autentica com uma conta de serviço do Google Cloud, adicionada como usuária
// da propriedade no Search Console. A chave fica em GOOGLE_SC_CREDENTIALS
// (o JSON da chave em base64). Sem a variável, a coleta é pulada.
// O Google mostra os dados com uns 2 a 3 dias de atraso.
import 'server-only'
import { createSign } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { db, schema } from '../db'
import { hojeSP, somarDias } from './datas'

type Chave = { client_email: string; private_key: string }

function lerChave(): Chave | null {
  const bruto = process.env.GOOGLE_SC_CREDENTIALS
  if (!bruto) return null
  return JSON.parse(Buffer.from(bruto, 'base64').toString('utf8'))
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString('base64url')

async function token(chave: Chave) {
  const agora = Math.floor(Date.now() / 1000)
  const corpo = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(
    JSON.stringify({
      iss: chave.client_email,
      scope: 'https://www.googleapis.com/auth/webmasters.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: agora,
      exp: agora + 3600,
    })
  )}`
  const assinatura = createSign('RSA-SHA256').update(corpo).sign(chave.private_key)
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corpo}.${b64url(assinatura)}` }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(`Google recusou a chave: ${j.error_description ?? j.error ?? r.status}`)
  return j.access_token as string
}

async function google<T>(tk: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`https://www.googleapis.com/webmasters/v3/${caminho}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${tk}`, 'content-type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
    cache: 'no-store',
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error?.message ?? `Erro ${r.status} no Search Console`)
  return j as T
}

/** A propriedade do site: a de domínio, se a conta tiver acesso, senão a de endereço */
async function propriedade(tk: string) {
  if (process.env.GOOGLE_SC_SITE) return process.env.GOOGLE_SC_SITE
  const { siteEntry = [] } = await google<{ siteEntry?: { siteUrl: string }[] }>(tk, 'sites')
  const urls = siteEntry.map((s) => s.siteUrl).filter((u) => u.includes('isapaglioni'))
  const site = urls.find((u) => u.startsWith('sc-domain:')) ?? urls[0]
  if (!site) throw new Error('A conta de serviço não tem acesso ao site no Search Console')
  return site
}

type Linha = { keys: string[]; clicks: number; impressions: number; position: number }

export async function coletarGoogle(empresaId: string) {
  const chave = lerChave()
  if (!chave) return { pulado: 'sem GOOGLE_SC_CREDENTIALS' }
  const tk = await token(chave)
  const site = encodeURIComponent(await propriedade(tk))

  // Primeira vez: 16 meses (o máximo que o Google guarda). Depois: refaz os últimos 10 dias, que ainda mudam.
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.googleDia).where(eq(schema.googleDia.empresaId, empresaId))
  const fim = somarDias(hojeSP(), -1)
  const inicio = somarDias(fim, total === 0 ? -480 : -10)

  const consultar = (dimensions: string[]) =>
    google<{ rows?: Linha[] }>(tk, `sites/${site}/searchAnalytics/query`, { startDate: inicio, endDate: fim, dimensions, rowLimit: 25000, dataState: 'all' }).then(
      (r) => r.rows ?? []
    )
  const [porDia, buscas, paginas] = await Promise.all([consultar(['date']), consultar(['date', 'query']), consultar(['date', 'page'])])

  const agrupar = (linhas: Linha[]) => {
    const m = new Map<string, Record<string, [number, number]>>()
    for (const l of linhas) {
      const dia = m.get(l.keys[0]) ?? {}
      dia[l.keys[1]] = [l.clicks, l.impressions]
      m.set(l.keys[0], dia)
    }
    return m
  }
  const buscasDia = agrupar(buscas)
  const paginasDia = agrupar(paginas.map((l) => ({ ...l, keys: [l.keys[0], l.keys[1].replace(/^https?:\/\/[^/]+/, '') || '/'] })))

  for (const l of porDia) {
    const dia = l.keys[0]
    const valores = {
      cliques: l.clicks,
      impressoes: l.impressions,
      posicao: Math.round(l.position * 10) / 10,
      buscas: buscasDia.get(dia) ?? {},
      paginas: paginasDia.get(dia) ?? {},
    }
    await db
      .insert(schema.googleDia)
      .values({ empresaId, dia, ...valores })
      .onConflictDoUpdate({ target: [schema.googleDia.empresaId, schema.googleDia.dia], set: valores })
  }
  return { dias: porDia.length, desde: inicio }
}
