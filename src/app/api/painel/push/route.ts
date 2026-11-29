// Liga, desliga e ajusta as notificações deste aparelho
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { usuarioAtual } from '../../../../lib/sessao'

export const dynamic = 'force-dynamic'

type Pedido = { endpoint?: string; keys?: { p256dh?: string; auth?: string }; equipe?: boolean }

const urlValida = (u?: string) => {
  try {
    return !!u && new URL(u).protocol === 'https:'
  } catch {
    return false
  }
}

/** Ativa (ou atualiza) a inscrição deste aparelho */
export async function POST(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const p = (await request.json().catch(() => ({}))) as Pedido
  if (!urlValida(p.endpoint) || !p.keys?.p256dh || !p.keys?.auth)
    return NextResponse.json({ erro: 'Inscrição inválida.' }, { status: 400 })

  const [linha] = await db
    .insert(schema.pushInscricoes)
    .values({
      empresaId: usuario.empresaId,
      usuarioId: usuario.id,
      endpoint: p.endpoint!,
      p256dh: p.keys.p256dh,
      auth: p.keys.auth,
      equipe: p.equipe ?? false,
    })
    .onConflictDoUpdate({
      target: schema.pushInscricoes.endpoint,
      set: { usuarioId: usuario.id, empresaId: usuario.empresaId, p256dh: p.keys.p256dh, auth: p.keys.auth },
    })
    .returning({ equipe: schema.pushInscricoes.equipe })
  return NextResponse.json({ ok: true, equipe: linha.equipe })
}

/** Muda a opção "receber também os avisos da equipe" */
export async function PATCH(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const p = (await request.json().catch(() => ({}))) as Pedido
  if (!p.endpoint || typeof p.equipe !== 'boolean') return NextResponse.json({ erro: 'Pedido inválido.' }, { status: 400 })
  await db
    .update(schema.pushInscricoes)
    .set({ equipe: p.equipe })
    .where(and(eq(schema.pushInscricoes.endpoint, p.endpoint), eq(schema.pushInscricoes.empresaId, usuario.empresaId)))
  return NextResponse.json({ ok: true })
}

/** Desliga as notificações deste aparelho */
export async function DELETE(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const p = (await request.json().catch(() => ({}))) as Pedido
  if (!p.endpoint) return NextResponse.json({ erro: 'Pedido inválido.' }, { status: 400 })
  await db
    .delete(schema.pushInscricoes)
    .where(and(eq(schema.pushInscricoes.endpoint, p.endpoint), eq(schema.pushInscricoes.empresaId, usuario.empresaId)))
  return NextResponse.json({ ok: true })
}

/** Estado deste aparelho (para a tela de Conta) */
export async function GET(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const endpoint = new URL(request.url).searchParams.get('endpoint')
  if (!endpoint) return NextResponse.json({ inscrito: false })
  const [linha] = await db
    .select({ equipe: schema.pushInscricoes.equipe })
    .from(schema.pushInscricoes)
    .where(and(eq(schema.pushInscricoes.endpoint, endpoint), eq(schema.pushInscricoes.empresaId, usuario.empresaId)))
  return NextResponse.json({ inscrito: !!linha, equipe: linha?.equipe ?? false })
}
