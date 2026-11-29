// Início do login com Google: manda a pessoa para a tela de conta do Google.
// Usa "state" (contra pedidos forjados) e PKCE (o código de volta só vale para este navegador).
import { createHash, randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const clientId = process.env.AUTH_GOOGLE_ID?.trim()
  if (!clientId) return NextResponse.json({ error: 'login com Google não configurado' }, { status: 500 })

  const state = randomBytes(16).toString('base64url')
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: new URL('/api/auth/callback/google', request.url).toString(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString()

  const res = NextResponse.redirect(url)
  const opts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/api/auth',
    maxAge: 10 * 60,
  }
  res.cookies.set('google_state', state, opts)
  res.cookies.set('google_verifier', verifier, opts)
  // Para onde voltar depois (só caminhos do próprio painel)
  const volta = new URL(request.url).searchParams.get('volta')
  if (volta && /^\/painel(\/[\w-]*)*$/.test(volta)) res.cookies.set('google_volta', volta, opts)
  return res
}
