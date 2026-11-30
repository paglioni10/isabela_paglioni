import 'server-only'
import { and, desc, eq, notLike } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { db, schema } from '../../../../../db'
import { linkDeLeitura } from '../../../../../lib/r2'
import { exigirUsuario } from '../../../../../lib/sessao'

/** Só a equipe entra no editor; a Isa volta para a tela de aprovação */
export async function exigirEquipe() {
  const usuario = await exigirUsuario()
  if (usuario.papel !== 'equipe') redirect('/painel/instagram')
  return usuario
}

/** Últimas fotos e vídeos enviados, com links temporários */
export async function biblioteca(empresaId: string) {
  const midias = await db
    .select({ id: schema.midias.id, tipo: schema.midias.tipo, chave: schema.midias.chave })
    .from(schema.midias)
    .where(and(eq(schema.midias.empresaId, empresaId), eq(schema.midias.estado, 'pronta'), notLike(schema.midias.chave, '%/comprovantes/%')))
    .orderBy(desc(schema.midias.criadoEm))
    .limit(80)
  return Promise.all(midias.map(async (m) => ({ id: m.id, tipo: m.tipo, url: await linkDeLeitura(m.chave) })))
}

/** Data do banco no formato do campo "datetime-local", no horário de Brasília */
export function paraCampo(data: Date | null) {
  if (!data) return ''
  const sp = new Date(data.getTime() - 3 * 60 * 60 * 1000)
  return sp.toISOString().slice(0, 16)
}
