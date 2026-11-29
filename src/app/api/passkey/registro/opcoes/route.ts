// Passo 1 do cadastro da digital: o servidor manda o desafio para o celular assinar
import { NextResponse } from 'next/server'
import { generateRegistrationOptions } from '@simplewebauthn/server'
import { eq } from 'drizzle-orm'
import { db, schema } from '../../../../../db'
import { usuarioAtual } from '../../../../../lib/sessao'
import { guardarDesafio, novoDesafio, rp } from '../../../../../lib/passkey'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const usuario = await usuarioAtual()
  if (!usuario) return NextResponse.json({ erro: 'Entre de novo para cadastrar a digital.' }, { status: 401 })

  const existentes = await db
    .select({ id: schema.passkeys.id, transportes: schema.passkeys.transportes })
    .from(schema.passkeys)
    .where(eq(schema.passkeys.usuarioId, usuario.id))

  const { rpID, rpName } = rp(request)
  const desafio = novoDesafio()
  const opcoes = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: usuario.email,
    userDisplayName: usuario.nome,
    userID: new Uint8Array(Buffer.from(usuario.id.replace(/-/g, ''), 'hex')),
    challenge: desafio,
    attestationType: 'none',
    // Não cadastra duas vezes a mesma chave no mesmo aparelho
    excludeCredentials: existentes.map((p) => ({ id: p.id, transports: p.transportes ?? undefined })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    preferredAuthenticatorType: 'localDevice',
  })
  await guardarDesafio('registro', opcoes.challenge)
  return NextResponse.json(opcoes)
}
