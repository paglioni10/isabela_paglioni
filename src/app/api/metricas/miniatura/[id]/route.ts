// Miniatura de um post do Instagram para a tela de métricas.
// Os links de imagem da Meta expiram em poucos dias: pede um novo e redireciona.
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../../../../db'
import { usuarioAtual } from '../../../../../lib/sessao'
import { graph } from '../../../../../lib/instagram'

export const dynamic = 'force-dynamic'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual()
  if (!usuario) return new NextResponse(null, { status: 401 })
  const { id } = await params
  const [post] = await db
    .select({ id: schema.instagramPosts.id })
    .from(schema.instagramPosts)
    .where(and(eq(schema.instagramPosts.id, id), eq(schema.instagramPosts.empresaId, usuario.empresaId)))
  if (!post) return new NextResponse(null, { status: 404 })
  try {
    const m = await graph<{ thumbnail_url?: string; media_url?: string }>(id, { fields: 'thumbnail_url,media_url' })
    const url = m.thumbnail_url ?? m.media_url
    if (!url) return new NextResponse(null, { status: 404 })
    return NextResponse.redirect(url, { status: 302, headers: { 'cache-control': 'private, max-age=3600' } })
  } catch {
    return new NextResponse(null, { status: 502 })
  }
}
