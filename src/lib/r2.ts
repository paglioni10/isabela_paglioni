// Arquivos do painel no Cloudflare R2 (bucket privado).
// Nada fica público: quem precisa ver um arquivo (o app, ou a Meta na hora de
// publicar) recebe um link assinado que expira sozinho. Fotos das casas das
// clientes nunca ficam abertas na internet.
import 'server-only'
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

let cliente: S3Client | null = null
function r2() {
  if (!cliente) {
    const conta = process.env.R2_ACCOUNT_ID?.trim()
    const chave = process.env.R2_ACCESS_KEY_ID?.trim()
    const segredo = process.env.R2_SECRET_ACCESS_KEY?.trim()
    if (!conta || !chave || !segredo) throw new Error('R2 não configurado')
    cliente = new S3Client({
      region: 'auto',
      endpoint: `https://${conta}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: chave, secretAccessKey: segredo },
    })
  }
  return cliente
}
const Bucket = () => process.env.R2_BUCKET?.trim() || 'painel-isa-midia'

/** Link para o celular enviar um arquivo pequeno (foto) direto ao bucket */
export const linkDeEnvio = (chave: string, mime: string, segundos = 15 * 60) =>
  getSignedUrl(r2(), new PutObjectCommand({ Bucket: Bucket(), Key: chave, ContentType: mime }), { expiresIn: segundos })

/** Link para ver ou baixar um arquivo. A Meta usa este link para buscar a mídia ao publicar. */
export const linkDeLeitura = (chave: string, segundos = 60 * 60) =>
  getSignedUrl(r2(), new GetObjectCommand({ Bucket: Bucket(), Key: chave }), { expiresIn: segundos })

/** Confere se o arquivo chegou, e com que tamanho e tipo */
export async function conferir(chave: string) {
  try {
    const r = await r2().send(new HeadObjectCommand({ Bucket: Bucket(), Key: chave }))
    return { bytes: r.ContentLength ?? 0, mime: r.ContentType ?? '' }
  } catch {
    return null
  }
}

export const apagar = (chave: string) => r2().send(new DeleteObjectCommand({ Bucket: Bucket(), Key: chave }))

/** Guarda um arquivo gerado pelo servidor (ex.: backup do banco) */
export const guardar = (chave: string, corpo: Uint8Array, mime: string) =>
  r2().send(new PutObjectCommand({ Bucket: Bucket(), Key: chave, Body: corpo, ContentType: mime }))

/** Lista os arquivos de uma pasta (até 1000) */
export async function listar(prefixo: string) {
  const r = await r2().send(new ListObjectsV2Command({ Bucket: Bucket(), Prefix: prefixo, MaxKeys: 1000 }))
  return (r.Contents ?? []).map((o) => ({ chave: o.Key!, bytes: o.Size ?? 0 }))
}

// ── Envio em partes (vídeos) ────────────────────────────────────────
// O vídeo vai em pedaços de 8 MB. Se a internet cair, só o pedaço que falhou
// é enviado de novo, e não o vídeo inteiro.

export const TAMANHO_PARTE = 8 * 1024 * 1024

export async function iniciarEnvioEmPartes(chave: string, mime: string) {
  const r = await r2().send(new CreateMultipartUploadCommand({ Bucket: Bucket(), Key: chave, ContentType: mime }))
  if (!r.UploadId) throw new Error('O R2 não abriu o envio em partes')
  return r.UploadId
}

export const linkDaParte = (chave: string, envioId: string, parte: number) =>
  getSignedUrl(r2(), new UploadPartCommand({ Bucket: Bucket(), Key: chave, UploadId: envioId, PartNumber: parte }), {
    expiresIn: 60 * 60,
  })

export const concluirEnvioEmPartes = (chave: string, envioId: string, partes: { numero: number; etag: string }[]) =>
  r2().send(
    new CompleteMultipartUploadCommand({
      Bucket: Bucket(),
      Key: chave,
      UploadId: envioId,
      MultipartUpload: { Parts: partes.sort((a, b) => a.numero - b.numero).map((p) => ({ PartNumber: p.numero, ETag: p.etag })) },
    })
  )

export const cancelarEnvioEmPartes = (chave: string, envioId: string) =>
  r2().send(new AbortMultipartUploadCommand({ Bucket: Bucket(), Key: chave, UploadId: envioId }))
