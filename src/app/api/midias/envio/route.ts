// Começa o envio de uma foto ou vídeo. O arquivo não passa pelo nosso servidor:
// o celular recebe um link e manda direto ao R2 (mais rápido e sem limite de tamanho da Vercel).
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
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

type Pedido = {
  id?: string
  mime?: string
  bytes?: number
  largura?: number
  altura?: number
  duracao?: number
  /** Fotos do trabalho: de qual serviço são, e se são do antes ou do depois */
  servicoId?: string
  momento?: string
}
const inteiro = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.round(n) : null)

export async function POST(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })

  const p = (await request.json().catch(() => ({}))) as Pedido
  const info = TIPOS[p.mime ?? '']
  if (!info) return NextResponse.json({ erro: 'Esse tipo de arquivo não é aceito. Envie foto (JPG, PNG) ou vídeo (MP4, MOV).' }, { status: 400 })
  const bytes = inteiro(p.bytes)
  if (!bytes || bytes > info.max) return NextResponse.json({ erro: 'Arquivo grande demais.' }, { status: 400 })

  // Serviço precisa ser da empresa; a cliente vem do próprio serviço
  let servicoId: string | null = null
  let clienteId: string | null = null
  if (p.servicoId && UUID.test(p.servicoId)) {
    const [s] = await db
      .select({ id: schema.servicos.id, clienteId: schema.servicos.clienteId })
      .from(schema.servicos)
      .where(and(eq(schema.servicos.id, p.servicoId), eq(schema.servicos.empresaId, usuario.empresaId)))
    if (s) ({ id: servicoId, clienteId } = s)
  }
  const momento = p.momento === 'antes' || p.momento === 'depois' ? p.momento : null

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
      servicoId,
      clienteId,
      momento,
      criadoPor: usuario.id,
    })
    .onConflictDoNothing()
    .returning({ id: schema.midias.id })
  // Já registrado: é o celular tentando de novo (a internet caiu no meio).
  // Se já chegou, avisa; se não, entrega links novos para o mesmo arquivo.
  let destino = { chave, mime: p.mime!, tipo: info.tipo }
  if (!existente) {
    const [antes] = await db
      .select()
      .from(schema.midias)
      .where(and(eq(schema.midias.id, id), eq(schema.midias.empresaId, usuario.empresaId)))
    if (!antes) return NextResponse.json({ erro: 'Este arquivo já foi registrado.' }, { status: 409 })
    if (antes.estado === 'pronta') return NextResponse.json({ id, modo: 'pronta' })
    destino = { chave: antes.chave, mime: antes.mime, tipo: antes.tipo }
  }

  if (destino.tipo === 'foto') {
    return NextResponse.json({ id, modo: 'simples', url: await linkDeEnvio(destino.chave, destino.mime) })
  }
  const envioId = await iniciarEnvioEmPartes(destino.chave, destino.mime)
  return NextResponse.json({ id, modo: 'partes', envioId, tamanhoParte: TAMANHO_PARTE, partes: Math.ceil(bytes / TAMANHO_PARTE) })
}
