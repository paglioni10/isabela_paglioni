// Link para enviar uma parte do vídeo (pedido parte a parte, então nunca expira no meio)
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../../../../db'
import { usuarioAtual } from '../../../../../lib/sessao'
import { linkDaParte } from '../../../../../lib/r2'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const { id } = await params
  const { envioId, numero } = (await request.json().catch(() => ({}))) as { envioId?: string; numero?: number }
  if (!envioId || !Number.isInteger(numero) || numero! < 1 || numero! > 10000)
    return NextResponse.json({ erro: 'Pedido inválido.' }, { status: 400 })

  const [midia] = await db
    .select({ chave: schema.midias.chave })
    .from(schema.midias)
    .where(and(eq(schema.midias.id, id), eq(schema.midias.empresaId, usuario.empresaId), eq(schema.midias.estado, 'pendente')))
  if (!midia) return NextResponse.json({ erro: 'Envio não encontrado.' }, { status: 404 })

  return NextResponse.json({ url: await linkDaParte(midia.chave, envioId, numero!) })
}
