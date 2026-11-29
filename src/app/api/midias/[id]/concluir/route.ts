// Fim do envio: junta as partes (vídeo), confere no R2 que o arquivo chegou
// inteiro e marca a mídia como pronta.
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../../../../db'
import { usuarioAtual } from '../../../../../lib/sessao'
import { concluirEnvioEmPartes, conferir } from '../../../../../lib/r2'

export const dynamic = 'force-dynamic'

type Pedido = { envioId?: string; partes?: { numero: number; etag: string }[] }

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const { id } = await params
  const p = (await request.json().catch(() => ({}))) as Pedido

  const [midia] = await db
    .select()
    .from(schema.midias)
    .where(and(eq(schema.midias.id, id), eq(schema.midias.empresaId, usuario.empresaId)))
  if (!midia) return NextResponse.json({ erro: 'Envio não encontrado.' }, { status: 404 })
  if (midia.estado === 'pronta') return NextResponse.json({ ok: true })

  try {
    if (midia.tipo === 'video') {
      if (!p.envioId || !p.partes?.length) return NextResponse.json({ erro: 'Faltam as partes do vídeo.' }, { status: 400 })
      await concluirEnvioEmPartes(midia.chave, p.envioId, p.partes)
    }
  } catch (err) {
    console.error('Juntar partes falhou:', err instanceof Error ? err.message : err)
    return NextResponse.json({ erro: 'O vídeo não terminou de chegar. Tente enviar de novo.' }, { status: 400 })
  }

  const arquivo = await conferir(midia.chave)
  if (!arquivo || arquivo.bytes === 0) return NextResponse.json({ erro: 'O arquivo não chegou. Tente enviar de novo.' }, { status: 400 })

  await db.update(schema.midias).set({ estado: 'pronta', bytes: arquivo.bytes }).where(eq(schema.midias.id, id))
  return NextResponse.json({ ok: true })
}
