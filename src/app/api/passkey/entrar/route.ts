// Passo 2 do login pela digital. Serve para duas coisas:
// - sem sessão: entra no painel;
// - com sessão da mesma pessoa: confirma a digital para abrir financeiro e clientes.
import { NextResponse } from 'next/server'
import { verifyAuthenticationResponse, type AuthenticationResponseJSON } from '@simplewebauthn/server'
import { eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { confirmarSessao, criarSessao, usuarioAtual } from '../../../../lib/sessao'
import { consumirDesafio, rp } from '../../../../lib/passkey'

export const dynamic = 'force-dynamic'

const recusa = (erro: string, status = 400) => NextResponse.json({ erro }, { status })

export async function POST(request: Request) {
  const desafio = await consumirDesafio('entrar')
  if (!desafio) return recusa('Demorou demais. Tente de novo.')

  let resposta: AuthenticationResponseJSON
  try {
    resposta = await request.json()
  } catch {
    return recusa('Resposta inválida.')
  }

  const [chave] = await db.select().from(schema.passkeys).where(eq(schema.passkeys.id, resposta.id))
  if (!chave) return recusa('Esta digital não está cadastrada no painel. Entre com o Google e cadastre de novo.', 401)

  const { rpID, origin } = rp(request)
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response: resposta,
      expectedChallenge: desafio,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: chave.id,
        publicKey: new Uint8Array(Buffer.from(chave.chavePublica, 'base64url')),
        counter: chave.contador,
        transports: chave.transportes ?? undefined,
      },
    })
    if (!verified) throw new Error('não verificado')
    await db
      .update(schema.passkeys)
      .set({ contador: authenticationInfo.newCounter, ultimoUso: new Date() })
      .where(eq(schema.passkeys.id, chave.id))
  } catch (err) {
    console.error('Login pela digital falhou:', err instanceof Error ? err.message : err)
    return recusa('Não deu para confirmar a digital. Tente de novo.', 401)
  }

  const atual = await usuarioAtual()
  if (atual && atual.id === chave.usuarioId) await confirmarSessao()
  else await criarSessao(chave.usuarioId, request.headers.get('user-agent'), { confirmado: true })
  return NextResponse.json({ ok: true })
}
