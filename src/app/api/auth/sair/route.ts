import { NextResponse } from 'next/server'
import { encerrarSessao } from '../../../../lib/sessao'

export const dynamic = 'force-dynamic'

// POST (e não GET) para que nenhum link ou imagem de fora consiga deslogar ninguém
export async function POST(request: Request) {
  await encerrarSessao()
  return NextResponse.redirect(new URL('/painel/entrar', request.url), { status: 303 })
}
