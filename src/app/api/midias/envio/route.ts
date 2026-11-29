// Começa o envio de uma foto ou vídeo. O arquivo não passa pelo nosso servidor:
// o celular recebe um link e manda direto ao R2 (mais rápido e sem limite de tamanho da Vercel).
import { NextResponse } from 'next/server'
import { db, schema } from '../../../../db'
import { usuarioAtual } from '../../../../lib/sessao'
import { iniciarEnvioEmPartes, linkDeEnvio, TAMANHO_PARTE } from '../../../../lib/r2'

export const dynamic = 'force-dynamic'

const TIPOS: Record<string, { tipo: 'foto' | 'video'; ext: string; max: number }> = {
  'image/jpeg': { tipo: 'foto', ext: 'jpg', max: 25 * 1024 * 1024 },
  'image/png': { tipo: 'foto', ext: 'png', max: 25 * 1024 * 1024 },
  'image/webp': { tipo: 'foto', ext: 'webp', max: 25 * 1024 * 1024 },
  'video/mp4': { tipo: 'video', ext: 'mp4', max: 2 * 1024 * 1024 * 1024 },
  'video/quicktime': { tipo: 'video', ext: 'mov', max: 2 * 1024 * 1024 * 1024 },
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Pedido = { id?: string; mime?: string; bytes?: number; largura?: number; altura?: number; duracao?: number }
const inteiro = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : null)

export async function POST(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })

  const p = (await request.json().catch(() => ({}))) as Pedido
  const info = TIPOS[p.mime ?? '']
  if (!info) return NextResponse.json({ erro: 'Esse tipo de arquivo não é aceito. Envie foto (JPG, PNG) ou vídeo (MP4, MOV).' }, { status: 400 })
  const bytes = inteiro(p.bytes)
  if (!bytes || bytes > info.max) return NextResponse.json({ erro: 'Arquivo grande demais.' }, { status: 400 })

  // O celular pode mandar o próprio ID (registro feito sem internet); senão, o banco cria
  const id = p.id && UUID.test(p.id) ? p.id.toLowerCase() : crypto.randomUUID()
  const agora = new Date()
  const chave = `${usuario.empresaId}/${agora.getUTCFullYear()}/${String(agora.getUTCMonth() + 1).padStart(2, '0')}/${id}.${info.ext}`

  const [existente] = await db
    .insert(schema.midias)
    .values({
      id,
      empresaId: usuario.empresaId,
      chave,
      tipo: info.tipo,
      mime: p.mime!,
      bytes,
      largura: inteiro(p.largura),
      altura: inteiro(p.altura),
      duracaoSegundos: inteiro(p.duracao),
      criadoPor: usuario.id,
    })
    .onConflictDoNothing()
    .returning({ id: schema.midias.id })
  if (!existente) return NextResponse.json({ erro: 'Este arquivo já foi registrado.' }, { status: 409 })

  if (info.tipo === 'foto') {
    return NextResponse.json({ id, modo: 'simples', url: await linkDeEnvio(chave, p.mime!) })
  }
  const envioId = await iniciarEnvioEmPartes(chave, p.mime!)
  return NextResponse.json({ id, modo: 'partes', envioId, tamanhoParte: TAMANHO_PARTE, partes: Math.ceil(bytes / TAMANHO_PARTE) })
}
