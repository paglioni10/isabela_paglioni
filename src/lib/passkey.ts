// Login por digital, rosto ou PIN do celular (passkeys / WebAuthn).
// A digital nunca sai do aparelho: o celular guarda uma chave privada e só
// assina um desafio; o servidor confere a assinatura com a chave pública.
import 'server-only'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const COOKIE = 'painel_desafio'
const VALIDADE_MS = 5 * 60 * 1000

/** Domínio das chaves: no site, vale para isapaglioni.com.br; em teste, localhost */
export function rp(request: Request) {
  const url = new URL(request.url)
  const rpID = url.hostname.endsWith('isapaglioni.com.br') ? 'isapaglioni.com.br' : url.hostname
  return { rpID, origin: url.origin, rpName: 'Painel da Isa' }
}

const assinar = (valor: string) => {
  const segredo = process.env.AUTH_SECRET
  if (!segredo) throw new Error('AUTH_SECRET não configurada')
  return createHmac('sha256', segredo).update(valor).digest('base64url')
}

/**
 * Guarda o desafio num cookie assinado e com prazo curto, amarrado ao tipo de
 * operação: um desafio de cadastro não serve para entrar, e vice-versa.
 */
export async function guardarDesafio(tipo: 'registro' | 'entrar', desafio: string) {
  const valor = `${tipo}.${desafio}.${Date.now() + VALIDADE_MS}`
  ;(await cookies()).set(COOKIE, `${valor}.${assinar(valor)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/passkey',
    maxAge: VALIDADE_MS / 1000,
  })
}

/** Lê e apaga o desafio (uso único). Devolve null se faltar, expirou ou foi alterado. */
export async function consumirDesafio(tipo: 'registro' | 'entrar'): Promise<string | null> {
  const jar = await cookies()
  const bruto = jar.get(COOKIE)?.value
  jar.delete({ name: COOKIE, path: '/api/passkey' })
  if (!bruto) return null
  const partes = bruto.split('.')
  if (partes.length !== 4) return null
  const [t, desafio, expira, assinatura] = partes
  const esperado = Buffer.from(assinar(`${t}.${desafio}.${expira}`))
  const recebido = Buffer.from(assinatura)
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null
  if (t !== tipo || Date.now() > Number(expira)) return null
  return desafio
}

export const novoDesafio = () => randomBytes(32).toString('base64url')

/** Nome amigável do aparelho para a lista em "Conta" */
export function nomeDoAparelho(userAgent: string | null) {
  const ua = userAgent ?? ''
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua)) return 'iPad'
  if (/Android/.test(ua)) {
    const modelo = ua.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1]?.trim()
    return modelo && modelo !== 'K' ? `Android (${modelo})` : 'Celular Android'
  }
  if (/Windows/.test(ua)) return 'Computador Windows'
  if (/Macintosh/.test(ua)) return 'Mac'
  return 'Aparelho'
}
