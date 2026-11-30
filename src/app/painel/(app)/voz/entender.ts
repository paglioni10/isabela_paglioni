'use server'

// Recebe a frase falada, pede ao Gemini as ações e completa cada uma com o que
// está no painel: qual cliente é (pelo nome falado), qual serviço, conflitos de horário.
// Nada é gravado aqui: o celular mostra cartões e só grava o que a Isa confirmar.

import { and, asc, eq, gte, lt, ne } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { normalizar } from '../../../../lib/clientes'
import { dataSP, hojeSP, partesSP, somarDias } from '../../../../lib/datas'
import { MODELOS_PADRAO, entenderFrase, type AcaoVoz } from '../../../../lib/voz-gemini'

export type ClienteAchada = { id: string; nome: string; bairro: string | null; endereco: string }
export type ServicoAchado = { id: string; inicio: string; fim: string | null; cliente: string; tipo: string | null; status: string }

export type Proposta = {
  acao: AcaoVoz
  /** Clientes com nome parecido (0 = cliente nova, 1 = achou, 2+ = escolher) */
  clientes: ClienteAchada[]
  /** Para remarcar, cancelar e finalizar: serviços dessa cliente que podem ser o certo */
  servicos: ServicoAchado[]
  tipoId: string | null
  /** Gasto: categoria achada pelo nome, e a lista para trocar */
  categoriaId: string | null
  categorias: { id: string; nome: string }[]
  /** Serviços no mesmo horário (para avisar) */
  conflitos: ServicoAchado[]
  /** Consulta: serviços do período */
  agenda: ServicoAchado[]
}

const DIA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^\d{2}:\d{2}$/

/** Acha clientes pelo nome falado: todas as palavras do nome precisam aparecer */
async function acharClientes(empresaId: string, nomeFalado?: string): Promise<ClienteAchada[]> {
  const palavras = normalizar(nomeFalado ?? '')
    .split(' ')
    .filter((p) => p.length >= 2)
  if (!palavras.length) return []
  const todas = await db
    .select({
      id: schema.clientes.id,
      nome: schema.clientes.nome,
      nomeBusca: schema.clientes.nomeBusca,
      bairro: schema.clientes.bairro,
      rua: schema.clientes.endereco,
      cidade: schema.clientes.cidade,
    })
    .from(schema.clientes)
    .where(eq(schema.clientes.empresaId, empresaId))
  return todas
    .filter((c) => palavras.every((p) => c.nomeBusca.split(' ').some((n) => n.startsWith(p))))
    .slice(0, 6)
    .map((c) => ({ id: c.id, nome: c.nome, bairro: c.bairro, endereco: [c.rua, c.bairro, c.cidade].filter(Boolean).join(', ') }))
}

async function servicosDe(empresaId: string, filtro: { clienteIds?: string[]; de: Date; ate: Date; status?: string }) {
  const { servicos, clientes, tiposServico } = schema
  const linhas = await db
    .select({
      id: servicos.id,
      inicio: servicos.inicio,
      fim: servicos.fim,
      status: servicos.status,
      clienteId: servicos.clienteId,
      cliente: clientes.nome,
      tipo: tiposServico.nome,
    })
    .from(servicos)
    .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
    .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
    .where(
      and(
        eq(servicos.empresaId, empresaId),
        gte(servicos.inicio, filtro.de),
        lt(servicos.inicio, filtro.ate),
        filtro.status ? eq(servicos.status, filtro.status as 'marcado') : ne(servicos.status, 'cancelado')
      )
    )
    .orderBy(asc(servicos.inicio))
  return linhas
    .filter((s) => !filtro.clienteIds || filtro.clienteIds.includes(s.clienteId))
    .map((s) => ({ id: s.id, inicio: s.inicio.toISOString(), fim: s.fim?.toISOString() ?? null, cliente: s.cliente, tipo: s.tipo, status: s.status }))
}

export async function entender(frase: string): Promise<{ ok: true; propostas: Proposta[] } | { ok: false; erro: string }> {
  const usuario = await exigirUsuario()
  const texto = frase.trim().slice(0, 500)
  if (texto.length < 3) return { ok: false, erro: 'Não ouvi nada. Tente de novo.' }
  const chave = process.env.GEMINI_API_KEY?.trim()
  if (!chave) return { ok: false, erro: 'O assistente de voz não está configurado.' }

  const tipos = await db
    .select({ id: schema.tiposServico.id, nome: schema.tiposServico.nome })
    .from(schema.tiposServico)
    .where(and(eq(schema.tiposServico.empresaId, usuario.empresaId), eq(schema.tiposServico.ativo, true)))
    .orderBy(asc(schema.tiposServico.ordem))
  const categorias = await db
    .select({ id: schema.categoriasGasto.id, nome: schema.categoriasGasto.nome })
    .from(schema.categoriasGasto)
    .where(and(eq(schema.categoriasGasto.empresaId, usuario.empresaId), eq(schema.categoriasGasto.ativo, true)))
    .orderBy(asc(schema.categoriasGasto.ordem))

  let acoes: AcaoVoz[]
  try {
    // GEMINI_MODEL (opcional) troca o modelo sem mexer no código; o padrão fica de reserva
    const modelo = process.env.GEMINI_MODEL?.trim()
    acoes = await entenderFrase(
      texto,
      hojeSP(),
      tipos.map((t) => t.nome),
      chave,
      modelo ? [modelo, ...MODELOS_PADRAO] : undefined,
      categorias.map((c) => c.nome)
    )
  } catch (err) {
    return { ok: false, erro: err instanceof Error ? err.message : 'O assistente não respondeu.' }
  }
  if (!acoes.length) acoes = [{ acao: 'nao_entendi' }]

  const hoje = hojeSP()
  const propostas: Proposta[] = []
  for (const a of acoes.slice(0, 5)) {
    // Limpa o que veio fora do formato
    if (a.data && !DIA.test(a.data)) delete a.data
    if (a.data_fim && !DIA.test(a.data_fim)) delete a.data_fim
    if (a.data_atual && !DIA.test(a.data_atual)) delete a.data_atual
    if (a.hora && !HORA.test(a.hora)) delete a.hora
    if (a.hora_fim && !HORA.test(a.hora_fim)) delete a.hora_fim

    const tipo = a.tipo_servico ? tipos.find((t) => normalizar(t.nome) === normalizar(a.tipo_servico!)) : undefined
    const categoria = a.categoria_gasto ? categorias.find((c) => normalizar(c.nome) === normalizar(a.categoria_gasto!)) : undefined
    const proposta: Proposta = {
      acao: a,
      clientes: [],
      servicos: [],
      tipoId: tipo?.id ?? null,
      categoriaId: categoria?.id ?? categorias.find((c) => c.nome === 'Outros')?.id ?? null,
      categorias,
      conflitos: [],
      agenda: [],
    }

    if (['marcar_servico', 'remarcar_servico', 'cancelar_servico', 'finalizar_servico', 'atualizar_cliente', 'lancar_gasto'].includes(a.acao)) {
      proposta.clientes = await acharClientes(usuario.empresaId, a.cliente)
    }

    // Gasto de um serviço: serviços da cliente dos últimos 30 dias até depois de amanhã (o mais recente primeiro)
    if (a.acao === 'lancar_gasto' && proposta.clientes.length) {
      proposta.servicos = (
        await servicosDe(usuario.empresaId, {
          clienteIds: proposta.clientes.map((c) => c.id),
          de: dataSP(somarDias(hoje, -30)),
          ate: dataSP(somarDias(hoje, 3)),
        })
      ).reverse()
    }

    // Serviço certo: da cliente, no dia dito ou o próximo/mais recente
    if (['remarcar_servico', 'cancelar_servico', 'finalizar_servico'].includes(a.acao) && proposta.clientes.length) {
      const dia = a.acao === 'remarcar_servico' ? a.data_atual : a.data
      const de = dia ? dataSP(dia) : dataSP(somarDias(hoje, a.acao === 'finalizar_servico' ? -30 : -1))
      const ate = dia ? dataSP(somarDias(dia, 1)) : dataSP(somarDias(hoje, a.acao === 'finalizar_servico' ? 2 : 120))
      proposta.servicos = await servicosDe(usuario.empresaId, {
        clienteIds: proposta.clientes.map((c) => c.id),
        de,
        ate,
        status: 'marcado',
      })
      if (a.acao === 'finalizar_servico') proposta.servicos.reverse() // o mais recente primeiro
    }

    // Conflito: outro serviço no mesmo dia em até 3 horas de distância
    if ((a.acao === 'marcar_servico' || a.acao === 'remarcar_servico') && a.data && a.hora) {
      const inicio = dataSP(a.data, a.hora)
      const doDia = await servicosDe(usuario.empresaId, { de: dataSP(a.data), ate: dataSP(somarDias(a.data, 1)), status: 'marcado' })
      proposta.conflitos = doDia.filter(
        (s) => Math.abs(new Date(s.inicio).getTime() - inicio.getTime()) < 3 * 3600_000 && !proposta.servicos.some((p) => p.id === s.id)
      )
    }

    if (a.acao === 'consultar_agenda') {
      const de = a.data ?? hoje
      const ate = a.data_fim && a.data_fim >= de ? a.data_fim : de
      proposta.agenda = await servicosDe(usuario.empresaId, { de: dataSP(de), ate: dataSP(somarDias(ate, 1)) })
    }
    propostas.push(proposta)
  }
  return { ok: true, propostas }
}

/** Remarca mantendo a duração do serviço */
export async function remarcar(id: string, dia: string, hora: string) {
  const { empresaId } = await exigirUsuario()
  if (!DIA.test(dia) || !HORA.test(hora)) return { ok: false as const, erro: 'Data ou hora inválida.' }
  const [s] = await db
    .select({ inicio: schema.servicos.inicio, fim: schema.servicos.fim })
    .from(schema.servicos)
    .where(and(eq(schema.servicos.id, id), eq(schema.servicos.empresaId, empresaId), eq(schema.servicos.status, 'marcado')))
  if (!s) return { ok: false as const, erro: 'Serviço não encontrado.' }
  const inicio = dataSP(dia, hora)
  const fim = s.fim ? new Date(inicio.getTime() + (s.fim.getTime() - s.inicio.getTime())) : null
  await db.update(schema.servicos).set({ inicio, fim }).where(eq(schema.servicos.id, id))
  return { ok: true as const, dia: partesSP(inicio).dia }
}

/** Atualiza só os campos ditos (aniversário, é mãe, telefone...). Dados pessoais: pede a digital. */
export async function atualizarClienteVoz(id: string, campos: Pick<AcaoVoz, 'aniversario_dia' | 'aniversario_mes' | 'aniversario_ano' | 'eh_mae' | 'telefone' | 'bairro' | 'endereco' | 'observacoes'>) {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return { ok: false as const, erro: 'precisa-digital' }
  const { telefoneDigitos } = await import('../../../../lib/clientes')
  const valores: Partial<typeof schema.clientes.$inferInsert> = {}
  const d = campos.aniversario_dia
  const m = campos.aniversario_mes
  if (d && m && d >= 1 && d <= 31 && m >= 1 && m <= 12) {
    valores.aniversarioDia = d
    valores.aniversarioMes = m
    if (campos.aniversario_ano && campos.aniversario_ano > 1900) valores.anoNascimento = campos.aniversario_ano
  }
  if (typeof campos.eh_mae === 'boolean') valores.ehMae = campos.eh_mae
  if (campos.telefone) {
    const t = telefoneDigitos(campos.telefone)
    if (t) valores.telefone = t
  }
  if (campos.bairro) valores.bairro = campos.bairro.slice(0, 80)
  if (campos.endereco) valores.endereco = campos.endereco.slice(0, 300)
  if (!Object.keys(valores).length && !campos.observacoes) return { ok: false as const, erro: 'Nada para atualizar.' }
  if (campos.observacoes) {
    const [c] = await db.select({ obs: schema.clientes.observacoes }).from(schema.clientes).where(eq(schema.clientes.id, id))
    valores.observacoes = [c?.obs, campos.observacoes].filter(Boolean).join('\n').slice(0, 2000)
  }
  const feito = await db
    .update(schema.clientes)
    .set(valores)
    .where(and(eq(schema.clientes.id, id), eq(schema.clientes.empresaId, usuario.empresaId)))
    .returning({ id: schema.clientes.id })
  return feito.length ? { ok: true as const } : { ok: false as const, erro: 'Cliente não encontrada.' }
}
