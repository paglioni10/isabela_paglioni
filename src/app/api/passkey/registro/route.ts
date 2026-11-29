// Passo 2 do cadastro da digital: confere a resposta do celular e guarda a chave pública
import { NextResponse } from 'next/server'
import { verifyRegistrationResponse, type RegistrationResponseJSON } from '@simplewebauthn/server'
import { db, schema } from '../../../../db'
import { confirmarSessao, usuarioAtual } from '../../../../lib/sessao'
import { consumirDesafio, nomeDoAparelho, rp } from '../../../../lib/passkey'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo para cadastrar a digital.' }, { status: 401 })

  const desafio = await consumirDesafio('registro')
  if (!desafio) return NextResponse.json({ erro: 'O cadastro demorou demais. Tente de novo.' }, { status: 400 })

  const { rpID, origin } = rp(request)
  try {
    const resposta = (await request.json()) as RegistrationResponseJSON
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response: resposta,
      expectedChallenge: desafio,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    })
    if (!verified) throw new Error('não verificado')

    const { credential } = registrationInfo
    await db.insert(schema.passkeys).values({
      id: credential.id,
      usuarioId: usuario.id,
      chavePublica: Buffer.from(credential.publicKey).toString('base64url'),
      contador: credential.counter,
      transportes: credential.transports ?? null,
      aparelho: nomeDoAparelho(request.headers.get('user-agent')),
    })
    // Acabou de usar a digital: já libera as áreas protegidas
    await confirmarSessao()
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Cadastro da digital falhou:', err instanceof Error ? err.message : err)
    return NextResponse.json({ erro: 'Não foi possível cadastrar a digital. Tente de novo.' }, { status: 400 })
  }
}
