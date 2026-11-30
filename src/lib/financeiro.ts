// Leitura do financeiro para as telas do painel
import 'server-only'
import { and, asc, desc, eq } from 'drizzle-orm'
import { db, schema } from '../db'
import { servicosEntre } from './agenda'
import { dataSP, diaCurto, hojeSP, partesSP, somarDias } from './datas'
import { linkDeLeitura } from './r2'

/** Categorias de gasto ativas, na ordem */
export const categoriasAtivas = (empresaId: string) =>
  db
    .select({ id: schema.categoriasGasto.id, nome: schema.categoriasGasto.nome })
    .from(schema.categoriasGasto)
    .where(and(eq(schema.categoriasGasto.empresaId, empresaId), eq(schema.categoriasGasto.ativo, true)))
    .orderBy(asc(schema.categoriasGasto.ordem), asc(schema.categoriasGasto.nome))

/** Serviços para escolher num gasto: últimos 45 dias até a próxima semana, mais recentes primeiro */
export async function servicosParaEscolher(empresaId: string) {
  const lista = await servicosEntre(empresaId, dataSP(somarDias(hojeSP(), -45)), dataSP(somarDias(hojeSP(), 8)))
  return lista
    .filter((s) => s.status !== 'cancelado')
    .reverse()
    .map((s) => ({ id: s.id, nome: [diaCurto(partesSP(s.inicio).dia), s.cliente, s.tipo].filter(Boolean).join(' · ') }))
}

/** Gastos de um serviço, com a categoria e o link (temporário) do comprovante */
export async function gastosDoServico(empresaId: string, servicoId: string) {
  const lista = await db
    .select({
      id: schema.gastos.id,
      valorCentavos: schema.gastos.valorCentavos,
      dia: schema.gastos.dia,
      descricao: schema.gastos.descricao,
      categoria: schema.categoriasGasto.nome,
      chaveComprovante: schema.midias.chave,
    })
    .from(schema.gastos)
    .leftJoin(schema.categoriasGasto, eq(schema.categoriasGasto.id, schema.gastos.categoriaId))
    .leftJoin(schema.midias, eq(schema.midias.id, schema.gastos.comprovanteMidiaId))
    .where(and(eq(schema.gastos.empresaId, empresaId), eq(schema.gastos.servicoId, servicoId)))
    .orderBy(desc(schema.gastos.dia), desc(schema.gastos.criadoEm))
  return Promise.all(
    lista.map(async ({ chaveComprovante, ...g }) => ({ ...g, comprovante: chaveComprovante ? await linkDeLeitura(chaveComprovante) : null }))
  )
}
