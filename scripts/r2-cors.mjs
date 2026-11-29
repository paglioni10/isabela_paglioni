// Libera o navegador (celular da Isa) a enviar arquivos direto ao bucket do R2.
// Só os endereços do painel podem; qualquer outro site é recusado pelo R2.
// Uso: npm run r2:cors
import { PutBucketCorsCommand, GetBucketCorsCommand, S3Client } from '@aws-sdk/client-s3'

try {
  process.loadEnvFile('.env.local')
} catch {}

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
})
const Bucket = process.env.R2_BUCKET || 'painel-isa-midia'

await s3.send(
  new PutBucketCorsCommand({
    Bucket,
    CORSConfiguration: {
      CORSRules: [
        {
          AllowedOrigins: ['https://www.isapaglioni.com.br', 'http://localhost:3000'],
          AllowedMethods: ['GET', 'PUT', 'HEAD'],
          AllowedHeaders: ['content-type'],
          // O ETag de cada parte do vídeo é necessário para concluir o envio
          ExposeHeaders: ['ETag'],
          MaxAgeSeconds: 3600,
        },
      ],
    },
  })
)
const { CORSRules } = await s3.send(new GetBucketCorsCommand({ Bucket }))
console.log('CORS do bucket:', JSON.stringify(CORSRules[0].AllowedOrigins))
