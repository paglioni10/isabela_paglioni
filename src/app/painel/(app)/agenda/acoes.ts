'use server'

// Agenda: marcar, editar e cancelar serviços.
// A agenda abre direto (opção C); só valores em dinheiro pedem a digital para aparecer.
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { normalizar, telefoneDigitos } from '../../../../lib/clientes'
import { dataSP, paraCentavos } from '../../../../lib/datas'

export type DadosServico = {
  clienteId: string
  /** Cadastro rápido, quando a cliente ainda não existe */
  novaCliente: { nome: string; telefone: string } | null
  tipoId: string
  dia: string
  horaInicio: string
  diaFim: string
  horaFim: string
  endereco: string
  valor: string
  assistentes: string
  observacoes: string
}
type Retorno = { ok: true; id: string } | { ok: false; erro: string }

const DIA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^\d{2}:\d{2}$/
const texto = (v: string, max = 300) => v.trim().slice(0, max) || null

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Cria (id null) ou edita um serviço. "novoId" é o ID gerado no celular: se o
 * mesmo envio chegar duas vezes (internet caiu no meio), o serviço não duplica.
 */
export async function salvarServico(id: string | null, d: DadosServico, novoId?: string): Promise<Retorno> {
  const usuario = await exigirUsuario()
  const { empresaId } = usuario

  if (!id && novoId && UUID.test(novoId)) {
    const [ja] = await db
      .select({ id: schema.servicos.id })
      .from(schema.servicos)
      .where(and(eq(schema.servicos.id, novoId), eq(schema.servicos.empresaId, empresaId)))
    if (ja) return { ok: true, id: ja.id }
  }

  if (!DIA.test(d.dia) || !HORA.test(d.horaInicio)) return { ok: false, erro: 'Escolha o dia e a hora.' }
  const inicio = dataSP(d.dia, d.horaInicio)
  let fim: Date | null = null
  if (d.horaFim) {
    const diaFim = d.diaFim && DIA.test(d.diaFim) ? d.diaFim : d.dia
    if (!HORA.test(d.horaFim)) return { ok: false, erro: 'Hora do fim inválida.' }
    fim = dataSP(diaFim, d.horaFim)
    if (fim <= inicio) return { ok: false, erro: 'O fim precisa ser depois do início.' }
  }
  const valorCentavos = d.valor.trim() ? paraCentavos(d.valor) : null
  if (d.valor.trim() && valorCentavos === null) return { ok: false, erro: 'O valor não parece certo. Ex.: 1.800 ou 1800,50' }

  // Tipo precisa ser da empresa
  let tipoId: string | null = null
  if (d.tipoId) {
    const [t] = await db
      .select({ id: schema.tiposServico.id })
      .from(schema.tiposServico)
      .where(and(eq(schema.tiposServico.id, d.tipoId), eq(schema.tiposServico.empresaId, empresaId)))
    if (!t) return { ok: false, erro: 'Tipo de serviço não encontrado.' }
    tipoId = t.id
  }

  // Cliente: existente (da empresa) ou cadastro rápido
  let clienteId: string
  if (d.novaCliente) {
    const nome = d.novaCliente.nome.trim()
    if (nome.length < 2) return { ok: false, erro: 'Escreva o nome da cliente nova.' }
    const telefone = d.novaCliente.telefone.trim() ? telefoneDigitos(d.novaCliente.telefone) : null
    if (d.novaCliente.telefone.trim() && !telefone) return { ok: false, erro: 'O telefone da cliente nova não parece certo.' }
    const [nova] = await db
      .insert(schema.clientes)
      .values({ empresaId, nome: nome.slice(0, 120), nomeBusca: normalizar(nome), telefone })
      .returning({ id: schema.clientes.id })
    clienteId = nova.id
  } else {
    const [c] = await db
      .select({ id: schema.clientes.id })
      .from(schema.clientes)
      .where(and(eq(schema.clientes.id, d.clienteId), eq(schema.clientes.empresaId, empresaId)))
    if (!c) return { ok: false, erro: 'Escolha a cliente.' }
    clienteId = c.id
  }

  const valores = {
    clienteId,
    tipoId,
    inicio,
    fim,
    endereco: texto(d.endereco),
    // Sem a digital, quem edita não vê o valor: campo vazio mantém o que já estava
    ...(d.valor.trim() || !id ? { valorCentavos } : {}),
    assistentes: texto(d.assistentes, 200),
    observacoes: texto(d.observacoes, 2000),
  }

  if (!id) {
    const [novo] = await db
      .insert(schema.servicos)
      .values({ ...(novoId && UUID.test(novoId) ? { id: novoId } : {}), empresaId, ...valores })
      .returning({ id: schema.servicos.id })
    revalidatePath('/painel/agenda')
    return { ok: true, id: novo.id }
  }
  const feito = await db
    .update(schema.servicos)
    .set(valores)
    .where(and(eq(schema.servicos.id, id), eq(schema.servicos.empresaId, empresaId)))
    .returning({ id: schema.servicos.id })
  revalidatePath('/painel/agenda')
  return feito.length ? { ok: true, id } : { ok: false, erro: 'Serviço não encontrado.' }
}

export async function cancelarServico(id: string): Promise<Retorno> {
  const { empresaId } = await exigirUsuario()
  const feito = await db
    .update(schema.servicos)
    .set({ status: 'cancelado', canceladoEm: new Date() })
    .where(and(eq(schema.servicos.id, id), eq(schema.servicos.empresaId, empresaId), eq(schema.servicos.status, 'marcado')))
    .returning({ id: schema.servicos.id })
  revalidatePath('/painel/agenda')
  return feito.length ? { ok: true, id } : { ok: false, erro: 'Só dá para cancelar serviço marcado.' }
}

/** Desfaz um cancelamento (marcou sem querer) */
export async function remarcarServico(id: string): Promise<Retorno> {
  const { empresaId } = await exigirUsuario()
  const feito = await db
    .update(schema.servicos)
    .set({ status: 'marcado', canceladoEm: null })
    .where(and(eq(schema.servicos.id, id), eq(schema.servicos.empresaId, empresaId), eq(schema.servicos.status, 'cancelado')))
    .returning({ id: schema.servicos.id })
  revalidatePath('/painel/agenda')
  return feito.length ? { ok: true, id } : { ok: false, erro: 'Este serviço não está cancelado.' }
}
