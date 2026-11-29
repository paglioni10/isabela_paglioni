// Remove a digital de um aparelho (por exemplo, celular perdido ou trocado)
import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { usuarioAtual } from '../../../../lib/sessao'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo.' }, { status: 401 })
  const { id } = (await request.json().catch(() => ({}))) as { id?: string }
  if (!id) return NextResponse.json({ erro: 'Aparelho não informado.' }, { status: 400 })
  // Só apaga chave da própria pessoa
  await db.delete(schema.passkeys).where(and(eq(schema.passkeys.id, id), eq(schema.passkeys.usuarioId, usuario.id)))
  return NextResponse.json({ ok: true })
}
