// Sessão de login do painel.
// O cookie guarda um código aleatório de 32 bytes; o banco guarda só o hash
// (SHA-256). Sair do painel ou apagar a sessão no banco derruba o acesso na hora.
import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { and, eq, gt, sql } from 'drizzle-orm'
import { db, schema } from '../db'

const COOKIE = 'painel_sessao'
const DURACAO_MS = 90 * 24 * 60 * 60 * 1000
/** Por quanto tempo a digital libera financeiro e dados das clientes */
export const CONFIRMACAO_MS = 10 * 60 * 1000

export type Usuario = {
  id: string
  empresaId: string
  email: string
  nome: string
  papel: 'dona' | 'equipe'
  /** Confirmou com a digital há pouco (libera as áreas protegidas) */
  confirmado: boolean
}

const hash = (token: string) => createHash('sha256').update(token).digest('base64url')

/** Abre uma sessão. Quem entra pela digital já fica confirmado (libera as áreas protegidas). */
export async function criarSessao(usuarioId: string, aparelho: string | null, { confirmado = false } = {}) {
  const token = randomBytes(32).toString('base64url')
  const expiraEm = new Date(Date.now() + DURACAO_MS)
  await db.insert(schema.sessoes).values({
    tokenHash: hash(token),
    usuarioId,
    expiraEm,
    aparelho: aparelho?.slice(0, 200),
    confirmadoEm: confirmado ? new Date() : null,
  })
  await db.update(schema.usuarios).set({ ultimoAcesso: new Date() }).where(eq(schema.usuarios.id, usuarioId))
  ;(await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiraEm,
  })
}

/** Usuário logado, ou null. Renova a sessão sozinha enquanto ela estiver em uso. */
export async function usuarioAtual(): Promise<Usuario | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const [linha] = await db
    .select({
      id: schema.usuarios.id,
      empresaId: schema.usuarios.empresaId,
      email: schema.usuarios.email,
      nome: schema.usuarios.nome,
      papel: schema.usuarios.papel,
      expiraEm: schema.sessoes.expiraEm,
      confirmadoEm: schema.sessoes.confirmadoEm,
    })
    .from(schema.sessoes)
    .innerJoin(schema.usuarios, eq(schema.usuarios.id, schema.sessoes.usuarioId))
    .where(and(eq(schema.sessoes.tokenHash, hash(token)), gt(schema.sessoes.expiraEm, sql`now()`)))
  if (!linha) return null

  // Renova no máximo uma vez por dia, para não escrever no banco a cada tela
  if (linha.expiraEm.getTime() - Date.now() < DURACAO_MS - 24 * 60 * 60 * 1000) {
    await db
      .update(schema.sessoes)
      .set({ expiraEm: new Date(Date.now() + DURACAO_MS) })
      .where(eq(schema.sessoes.tokenHash, hash(token)))
  }
  const { expiraEm, confirmadoEm, ...usuario } = linha
  return { ...usuario, confirmado: !!confirmadoEm && Date.now() - confirmadoEm.getTime() < CONFIRMACAO_MS }
}

/** Para páginas do painel: sem login, vai para a tela de entrar. */
export async function exigirUsuario(): Promise<Usuario> {
  const usuario = await usuarioAtual()
  if (!usuario) redirect('/painel/entrar')
  return usuario
}

/** Marca a sessão atual como confirmada pela digital agora. */
export async function confirmarSessao() {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return
  await db.update(schema.sessoes).set({ confirmadoEm: new Date() }).where(eq(schema.sessoes.tokenHash, hash(token)))
}

export async function encerrarSessao() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token) await db.delete(schema.sessoes).where(eq(schema.sessoes.tokenHash, hash(token)))
  jar.delete(COOKIE)
}

/** Procura quem pode entrar pelo e-mail (sem diferenciar maiúsculas). */
export async function usuarioPorEmail(email: string) {
  const [usuario] = await db
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(sql`lower(${schema.usuarios.email}) = lower(${email})`)
  return usuario ?? null
}
