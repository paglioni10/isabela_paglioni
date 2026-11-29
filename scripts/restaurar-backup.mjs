// Restaura um backup diário do banco (feito por /api/backup e guardado no R2).
//
// Uso:
//   npm run backup:restaurar                       lista os backups e mostra o mais recente
//   npm run backup:restaurar -- 2026-11-29         mostra o que tem no backup desse dia
//   npm run backup:restaurar -- 2026-11-29 --baixar    salva uma cópia em backups/ no computador
//   npm run backup:restaurar -- 2026-11-29 --gravar    grava no banco do DATABASE_URL
//
// --gravar só acrescenta o que falta (linhas que já existem ficam como estão), então
// serve tanto para um banco novo e vazio quanto para recuperar algo apagado sem querer.
// Para um banco novo: crie as tabelas antes com npm run db:migrar.
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { neon } from '@neondatabase/serverless'
import { GetObjectCommand, ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3'

try {
  process.loadEnvFile('.env.local')
} catch {}
const e = process.env
const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: e.R2_ACCESS_KEY_ID, secretAccessKey: e.R2_SECRET_ACCESS_KEY },
})
const Bucket = e.R2_BUCKET || 'painel-isa-midia'

const args = process.argv.slice(2)
const gravar = args.includes('--gravar')
const baixar = args.includes('--baixar')
let dia = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a))

const lista = ((await r2.send(new ListObjectsV2Command({ Bucket, Prefix: 'backups/' }))).Contents ?? [])
  .map((o) => o.Key)
  .sort()
if (!lista.length) {
  console.log('Nenhum backup no R2 ainda.')
  process.exit(0)
}
if (!dia) {
  console.log(`Backups disponíveis (${lista.length}): ${lista.map((k) => k.slice(8, 18)).join(', ')}\n`)
  dia = lista.at(-1).slice(8, 18)
}
const chave = `backups/${dia}.json.gz`
if (!lista.includes(chave)) {
  console.error(`Não existe backup de ${dia}.`)
  process.exit(1)
}

const obj = await r2.send(new GetObjectCommand({ Bucket, Key: chave }))
const compactado = Buffer.from(await obj.Body.transformToByteArray())
const backup = JSON.parse(gunzipSync(compactado).toString('utf8'))
console.log(`Backup de ${dia} (feito em ${new Date(backup.criadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}):`)
for (const [tabela, linhas] of Object.entries(backup.tabelas)) console.log(`  ${tabela}: ${linhas.length}`)

if (baixar) {
  fs.mkdirSync('backups', { recursive: true })
  fs.writeFileSync(`backups/${dia}.json.gz`, compactado)
  console.log(`\nCópia salva em backups/${dia}.json.gz (essa pasta não vai para o GitHub).`)
}

if (!gravar) {
  if (!baixar) console.log('\nNada foi gravado. Use --gravar para restaurar ou --baixar para salvar uma cópia.')
  process.exit(0)
}

// Os nomes no backup estão como no código (criadoEm); no banco, como criado_em
const coluna = (nome) => nome.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`)
const sql = neon(e.DATABASE_URL)
console.log('\nGravando no banco...')
for (const [tabela, linhas] of Object.entries(backup.tabelas)) {
  let novas = 0
  for (const linha of linhas) {
    const nomes = Object.keys(linha)
    const valores = nomes.map((n) => linha[n])
    const r = await sql.query(
      `insert into ${tabela} (${nomes.map(coluna).join(', ')}) values (${nomes.map((_, i) => `$${i + 1}`).join(', ')}) on conflict do nothing returning 1`,
      valores
    )
    novas += r.length
  }
  console.log(`  ${tabela}: ${novas} linha(s) acrescentada(s), ${linhas.length - novas} já existia(m)`)
}
console.log('Pronto.')
