// Leitura da agenda para as telas do painel
import 'server-only'
import { and, asc, eq, gte, lt } from 'drizzle-orm'
import { db, schema } from '../db'

const { servicos, clientes, tiposServico } = schema
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const campos = {
  id: servicos.id,
  inicio: servicos.inicio,
  fim: servicos.fim,
  status: servicos.status,
  endereco: servicos.endereco,
  valorCentavos: servicos.valorCentavos,
  assistentes: servicos.assistentes,
  observacoes: servicos.observacoes,
  finalizadoEm: servicos.finalizadoEm,
  recebidoEm: servicos.recebidoEm,
  formaPagamento: servicos.formaPagamento,
  tipoId: servicos.tipoId,
  tipo: tiposServico.nome,
  clienteId: clientes.id,
  cliente: clientes.nome,
  telefone: clientes.telefone,
  bairro: clientes.bairro,
}

/** Serviços que começam entre dois instantes (inclui cancelados, para a Isa ver) */
export function servicosEntre(empresaId: string, de: Date, ate: Date) {
  return db
    .select(campos)
    .from(servicos)
    .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
    .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
    .where(and(eq(servicos.empresaId, empresaId), gte(servicos.inicio, de), lt(servicos.inicio, ate)))
    .orderBy(asc(servicos.inicio))
}

export async function buscarServico(empresaId: string, id: string) {
  if (!UUID.test(id)) return null
  const [s] = await db
    .select(campos)
    .from(servicos)
    .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
    .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
    .where(and(eq(servicos.id, id), eq(servicos.empresaId, empresaId)))
  return s ?? null
}

/** Clientes e tipos de serviço para o formulário */
export async function opcoesDoFormulario(empresaId: string) {
  const [lista, tipos] = await Promise.all([
    db
      .select({
        id: clientes.id,
        nome: clientes.nome,
        nomeBusca: clientes.nomeBusca,
        bairro: clientes.bairro,
        rua: clientes.endereco,
        cidade: clientes.cidade,
      })
      .from(clientes)
      .where(eq(clientes.empresaId, empresaId))
      .orderBy(asc(clientes.nomeBusca)),
    db
      .select({ id: tiposServico.id, nome: tiposServico.nome })
      .from(tiposServico)
      .where(and(eq(tiposServico.empresaId, empresaId), eq(tiposServico.ativo, true)))
      .orderBy(asc(tiposServico.ordem), asc(tiposServico.nome)),
  ])
  return {
    clientes: lista.map(({ rua, cidade, ...c }) => ({ ...c, endereco: [rua, c.bairro, cidade].filter(Boolean).join(', ') })),
    tipos,
  }
}

export const NOMES_STATUS: Record<string, string> = { marcado: 'Marcado', finalizado: 'Finalizado', cancelado: 'Cancelado' }
