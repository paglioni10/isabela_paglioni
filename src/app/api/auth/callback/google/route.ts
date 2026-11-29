// Volta do login com Google. Troca o código pelo e-mail da conta e só abre a
// sessão se o e-mail estiver cadastrado no painel (npm run usuario).
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { criarSessao, encerrarSessao, usuarioPorEmail } from '../../../../../lib/sessao'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const erro = (motivo: string) => NextResponse.redirect(new URL(`/painel/entrar?erro=${motivo}`, request.url))

  const jar = await cookies()
  const state = jar.get('google_state')?.value
  const verifier = jar.get('google_verifier')?.value
  const volta = jar.get('google_volta')?.value
  jar.delete({ name: 'google_state', path: '/api/auth' })
  jar.delete({ name: 'google_verifier', path: '/api/auth' })
  jar.delete({ name: 'google_volta', path: '/api/auth' })

  const code = url.searchParams.get('code')
  if (url.searchParams.get('error')) return erro('cancelado')
  if (!code || !state || !verifier || url.searchParams.get('state') !== state) return erro('expirado')

  // Troca o código pelo token direto com o Google (servidor a servidor)
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.AUTH_GOOGLE_ID!.trim(),
      client_secret: process.env.AUTH_GOOGLE_SECRET!.trim(),
      redirect_uri: new URL('/api/auth/callback/google', request.url).toString(),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  })
  if (!tokenRes.ok) {
    console.error('Login Google: troca do código falhou', tokenRes.status, await tokenRes.text())
    return erro('google')
  }
  const { access_token } = (await tokenRes.json()) as { access_token: string }

  const perfilRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: `Bearer ${access_token}` },
  })
  if (!perfilRes.ok) return erro('google')
  const perfil = (await perfilRes.json()) as { email?: string; email_verified?: boolean }
  if (!perfil.email || !perfil.email_verified) return erro('sem-acesso')

  const usuario = await usuarioPorEmail(perfil.email)
  if (!usuario) return erro('sem-acesso')

  // Login acabou de ser feito com a senha do Google: vale como confirmação recente
  await encerrarSessao()
  await criarSessao(usuario.id, request.headers.get('user-agent'), { confirmado: true })
  const destino = volta && /^\/painel(\/[\w-]*)*$/.test(volta) ? volta : '/painel'
  return NextResponse.redirect(new URL(destino, request.url))
}
