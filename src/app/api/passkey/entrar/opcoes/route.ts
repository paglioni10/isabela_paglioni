// Passo 1 do login pela digital. Não pede e-mail: o próprio celular sabe qual
// chave usar para este site e mostra a confirmação da digital.
import { NextResponse } from 'next/server'
import { generateAuthenticationOptions } from '@simplewebauthn/server'
import { guardarDesafio, novoDesafio, rp } from '../../../../../lib/passkey'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const opcoes = await generateAuthenticationOptions({
    rpID: rp(request).rpID,
    challenge: novoDesafio(),
    userVerification: 'required',
  })
  await guardarDesafio('entrar', opcoes.challenge)
  return NextResponse.json(opcoes)
}
