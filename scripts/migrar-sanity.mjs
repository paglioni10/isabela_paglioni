// Copia do Sanity para o banco novo: posts do Instagram (com fotos e vídeos, que
// vão para o R2), contador de visitas do site e aparelhos com notificação.
//
// Pode rodar quantas vezes precisar: cada coisa tem um ID fixo derivado do ID do
// Sanity, então nada duplica. Rode de novo logo antes da troca para pegar o que
// entrou no Sanity nesse meio tempo.
//
// Uso: npm run migrar:sanity            (mostra o que faria)
//      npm run migrar:sanity -- --gravar (grava de verdade)
//      npm run migrar:sanity -- --gravar --sem-aparelhos (sem copiar as notificações)
import { createHash } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { createClient } from 'next-sanity'
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

try {
  process.loadEnvFile('.env.local')
} catch {}
const e = process.env
const gravar = process.argv.includes('--gravar')
// Para testes: não copia os aparelhos (evita mandar aviso de teste ao celular da Isa)
const semAparelhos = process.argv.includes('--sem-aparelhos')
const sql = neon(e.DATABASE_URL)
const sanity = createClient({
  projectId: e.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: e.NEXT_PUBLIC_SANITY_DATASET,
  apiVersion: '2024-01-01',
  useCdn: false,
  token: e.SANITY_API_WRITE_TOKEN,
  perspective: 'published',
})
const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY },
})

/** UUID fixo a partir de um texto (o mesmo ID do Sanity sempre vira o mesmo UUID) */
function uuidDe(texto) {
  const h = createHash('sha1').update(`isa-paglioni:${texto}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`
}

const [empresa] = await sql.query('select id from empresas order by criado_em limit 1')
if (!empresa) throw new Error('Nenhuma empresa no banco. Rode npm run usuario primeiro.')
const empresaId = empresa.id
console.log(gravar ? 'GRAVANDO no banco novo.\n' : 'Só mostrando (use --gravar para gravar).\n')

// ── Posts do Instagram ──────────────────────────────────────────────
const STATUS = { rascunho: 'rascunho', aguardando: 'aguardando', ajuste: 'ajuste', aprovado: 'aprovado', publicando: 'publicando', publicado: 'publicado', erro: 'erro' }
const posts = await sanity.fetch(`*[_type == "instagramPost"]{
  _id, status, format, scheduledAt, caption, tags, collab, reason, feedback, approvedAt, publishedAt, permalink, mediaId, error,
  media[]{ _key, _type, "url": asset->url, "mime": asset->mimeType, "w": asset->metadata.dimensions.width, "h": asset->metadata.dimensions.height },
  "capa": cover.asset->{ _id, url }
}`)

async function copiarMidia(chaveSanity, url, ehFoto) {
  const id = uuidDe(`midia:${chaveSanity}`)
  const [ja] = await sql.query('select id from midias where id = $1', [id])
  if (ja) return id
  const ext = ehFoto ? 'jpg' : url.split('.').pop().split('?')[0] === 'mov' ? 'mov' : 'mp4'
  const mime = ehFoto ? 'image/jpeg' : ext === 'mov' ? 'video/quicktime' : 'video/mp4'
  const chave = `${empresaId}/sanity/${id}.${ext}`
  if (!gravar) return id
  // Fotos saem do Sanity já em JPG e reduzidas (lado maior de 2048 px)
  const res = await fetch(ehFoto ? `${url}?fm=jpg&q=90&w=2048&h=2048&fit=max` : url)
  if (!res.ok) throw new Error(`Não baixou ${url}: ${res.status}`)
  const corpo = Buffer.from(await res.arrayBuffer())
  await r2.send(new PutObjectCommand({ Bucket: e.R2_BUCKET, Key: chave, Body: corpo, ContentType: mime }))
  await r2.send(new HeadObjectCommand({ Bucket: e.R2_BUCKET, Key: chave }))
  await sql.query(
    `insert into midias (id, empresa_id, chave, tipo, mime, bytes, estado) values ($1, $2, $3, $4, $5, $6, 'pronta') on conflict do nothing`,
    [id, empresaId, chave, ehFoto ? 'foto' : 'video', mime, corpo.length]
  )
  return id
}

for (const p of posts) {
  const id = uuidDe(`post:${p._id}`)
  const [ja] = await sql.query('select id from posts where id = $1', [id])
  const rotulo = `${p.format} · ${p.status} · ${(p.caption ?? '').split('\n')[0].slice(0, 40)}`
  if (ja) {
    console.log(`post já migrado: ${rotulo}`)
    continue
  }
  console.log(`post: ${rotulo} (${p.media?.length ?? 0} mídia(s))`)
  const ids = []
  for (const m of p.media ?? []) if (m.url) ids.push(await copiarMidia(`${p._id}:${m._key}`, m.url, m._type === 'image'))
  const capaId = p.capa?.url ? await copiarMidia(`capa:${p.capa._id}`, p.capa.url, true) : null
  if (!gravar) continue
  // Post que estava no meio do envio volta para "aprovado" (o publicador novo recomeça do zero)
  const status = p.status === 'publicando' ? 'aprovado' : (STATUS[p.status] ?? 'rascunho')
  await sql.query(
    `insert into posts (id, empresa_id, status, formato, agendado_para, legenda, marcacoes, collab, motivo, feedback, capa_midia_id,
       aprovado_em, publicado_em, permalink, instagram_media_id, erro, notificado_em, lembrado_em, ajuste_notificado_em)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16, now(), now(), now())
     on conflict do nothing`,
    [
      id, empresaId, status, p.format, p.scheduledAt ?? null, p.caption ?? '',
      (p.tags ?? []).map((t) => t.trim().replace(/^@/, '').toLowerCase()).filter(Boolean),
      !!p.collab, p.reason ?? null, p.feedback ?? null, capaId,
      p.approvedAt ?? null, p.publishedAt ?? null, p.permalink ?? null, p.mediaId ?? null, p.error ?? null,
    ]
  )
  for (const [ordem, midiaId] of ids.entries())
    await sql.query('insert into post_midias (post_id, midia_id, ordem) values ($1, $2, $3) on conflict do nothing', [id, midiaId, ordem])
}

// ── Contador de visitas do site ─────────────────────────────────────
// O Sanity é a fonte até a troca: aqui o valor dele substitui o do banco novo.
const dias = await sanity.fetch(`*[_type == "metricaDia"]{ dia, visitas, cliques, visitasPorOrigem, cliquesPorOrigem, cliquesPorLocal } | order(dia asc)`)
console.log(`\nmétricas: ${dias.length} dia(s) (${dias.map((d) => `${d.dia}: ${d.visitas ?? 0} visitas/${d.cliques ?? 0} cliques`).join(', ')})`)
if (gravar)
  for (const d of dias)
    await sql.query(
      `insert into metricas_dia (empresa_id, dia, visitas, cliques, visitas_por_origem, cliques_por_origem, cliques_por_local)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (empresa_id, dia) do update set visitas = excluded.visitas, cliques = excluded.cliques,
         visitas_por_origem = excluded.visitas_por_origem, cliques_por_origem = excluded.cliques_por_origem,
         cliques_por_local = excluded.cliques_por_local`,
      [empresaId, d.dia, d.visitas ?? 0, d.cliques ?? 0, d.visitasPorOrigem ?? {}, d.cliquesPorOrigem ?? {}, d.cliquesPorLocal ?? {}]
    )

// ── Aparelhos com notificação ───────────────────────────────────────
// Continuam recebendo avisos; ao tocar, abrem o painel novo.
const inscricoes = await sanity.fetch(`*[_type == "pushSubscription" && defined(endpoint)]{ endpoint, keys, equipe }`)
console.log(`notificações: ${inscricoes.length} aparelho(s), ${inscricoes.filter((i) => i.equipe).length} com avisos da equipe`)
if (gravar && !semAparelhos)
  for (const i of inscricoes)
    if (i.keys?.p256dh && i.keys?.auth)
      await sql.query(
        `insert into push_inscricoes (empresa_id, endpoint, p256dh, auth, equipe) values ($1, $2, $3, $4, $5)
         on conflict (endpoint) do nothing`,
        [empresaId, i.endpoint, i.keys.p256dh, i.keys.auth, !!i.equipe]
      )

console.log(gravar ? '\nPronto.' : '\nNada foi gravado.')
