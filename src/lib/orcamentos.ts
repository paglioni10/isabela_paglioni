// Leitura de orçamentos, modelos e ajustes para as telas do painel
import 'server-only'
import { and, asc, desc, eq, inArray, isNotNull } from 'drizzle-orm'
import { db, schema } from '../db'

const { ajustesOrcamento, modelosOrcamento, orcamentos, clientes, tiposServico, servicos, gastos } = schema
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Ajustes da empresa (cria com os padrões se ainda não existir) */
export async function lerAjustes(empresaId: string) {
  const [a] = await db.select().from(ajustesOrcamento).where(eq(ajustesOrcamento.empresaId, empresaId))
  if (a) return a
  const [novo] = await db.insert(ajustesOrcamento).values({ empresaId }).onConflictDoNothing().returning()
  return novo ?? (await db.select().from(ajustesOrcamento).where(eq(ajustesOrcamento.empresaId, empresaId)))[0]
}

/** Modelos de orçamento, um por tipo de serviço ativo */
export const listarModelos = (empresaId: string) =>
  db
    .select({
      id: modelosOrcamento.id,
      tipoId: modelosOrcamento.tipoId,
      tipo: tiposServico.nome,
      titulo: modelosOrcamento.titulo,
      etapas: modelosOrcamento.etapas,
      escopo: modelosOrcamento.escopo,
      observacoes: modelosOrcamento.observacoes,
      dias: modelosOrcamento.dias,
      horasPorDia: modelosOrcamento.horasPorDia,
      pessoas: modelosOrcamento.pessoas,
    })
    .from(modelosOrcamento)
    .innerJoin(tiposServico, eq(tiposServico.id, modelosOrcamento.tipoId))
    .where(and(eq(modelosOrcamento.empresaId, empresaId), eq(tiposServico.ativo, true)))
    .orderBy(asc(tiposServico.ordem))

export async function buscarOrcamento(empresaId: string, id: string) {
  if (!UUID.test(id)) return null
  const [o] = await db
    .select({
      orcamento: orcamentos,
      cliente: clientes.nome,
      bairro: clientes.bairro,
      telefone: clientes.telefone,
      tipo: tiposServico.nome,
    })
    .from(orcamentos)
    .innerJoin(clientes, eq(clientes.id, orcamentos.clienteId))
    .leftJoin(tiposServico, eq(tiposServico.id, orcamentos.tipoId))
    .where(and(eq(orcamentos.id, id), eq(orcamentos.empresaId, empresaId)))
  return o ? { ...o.orcamento, cliente: o.cliente, bairro: o.bairro, telefone: o.telefone, tipo: o.tipo } : null
}

/** Tudo o que o formulário precisa: clientes, modelos e ajustes */
export async function dadosDoFormulario(empresaId: string) {
  const [lista, modelos, ajustes] = await Promise.all([
    db
      .select({ id: clientes.id, nome: clientes.nome, nomeBusca: clientes.nomeBusca, bairro: clientes.bairro })
      .from(clientes)
      .where(eq(clientes.empresaId, empresaId))
      .orderBy(asc(clientes.nomeBusca)),
    listarModelos(empresaId),
    lerAjustes(empresaId),
  ])
  return {
    clientes: lista,
    modelos,
    ajustes: {
      horaBaseCentavos: ajustes.horaBaseCentavos,
      diariaAssistenteCentavos: ajustes.diariaAssistenteCentavos,
      kmCarroCentavos: ajustes.kmCarroCentavos,
      kmUberCentavos: ajustes.kmUberCentavos,
      temSaida: !!ajustes.cepSaida,
    },
    padroes: { sinalPct: ajustes.sinalPct, formasPagamento: ajustes.formasPagamento },
  }
}

const emReais = (c: number | null) => (c === null ? '' : (c / 100).toLocaleString('pt-BR'))
export { emReais }

export const numeroDoOrcamento =(o: { ano: number; numero: number }) => `${o.ano}-${String(o.numero).padStart(3, '0')}`

/**
 * Margem real dos últimos serviços FINALIZADOS do mesmo tipo (com valor):
 * valor médio e quanto sobrou em média depois dos gastos lançados.
 */
export async function margemReal(empresaId: string, tipoId: string) {
  if (!UUID.test(tipoId)) return null
  const feitos = await db
    .select({ id: servicos.id, valor: servicos.valorCentavos })
    .from(servicos)
    .where(and(eq(servicos.empresaId, empresaId), eq(servicos.tipoId, tipoId), eq(servicos.status, 'finalizado'), isNotNull(servicos.valorCentavos)))
    .orderBy(desc(servicos.inicio))
    .limit(10)
  if (!feitos.length) return null
  const custos = await db
    .select({ servicoId: gastos.servicoId, valor: gastos.valorCentavos })
    .from(gastos)
    .where(inArray(gastos.servicoId, feitos.map((f) => f.id)))
  const receita = feitos.reduce((s, f) => s + (f.valor ?? 0), 0)
  const gasto = custos.reduce((s, g) => s + g.valor, 0)
  return {
    quantidade: feitos.length,
    valorMedioCentavos: Math.round(receita / feitos.length),
    margemPct: receita ? Math.round(((receita - gasto) / receita) * 100) : null,
  }
}
