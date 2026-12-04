'use server'

// Orçamentos. Envolvem valores, então tudo pede a digital confirmada há pouco.
import { and, eq, max } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { normalizar, telefoneDigitos } from '../../../../lib/clientes'
import { dataSP, paraCentavos } from '../../../../lib/datas'
import { lerAjustes, margemReal } from '../../../../lib/orcamentos'
import { coordenadasDoCep, coordenadasDoEndereco, coordenadasDoTexto, rota, type Coordenadas } from '../../../../lib/distancia'

const { orcamentos, ajustesOrcamento, clientes, servicos } = schema
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function exigirConfirmado() {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) throw new Error('Confirme com a digital de novo.')
  return usuario
}

export type DadosOrcamento = {
  clienteId: string
  novaCliente: { nome: string; telefone: string } | null
  tipoId: string
  titulo: string
  etapas: string
  escopo: string
  observacoes: string
  valor: string
  sinalPct: number
  formasPagamento: string
  incluirConsignado: boolean
  /** Conta da calculadora (só para ela) */
  calculo: Record<string, unknown> | null
}
type Retorno = { ok: true; id: string } | { ok: false; erro: string }

export async function salvarOrcamento(id: string | null, d: DadosOrcamento): Promise<Retorno> {
  let usuario
  try {
    usuario = await exigirConfirmado()
  } catch (err) {
    return { ok: false, erro: (err as Error).message }
  }
  const { empresaId } = usuario
  const valorCentavos = paraCentavos(d.valor)
  if (!valorCentavos) return { ok: false, erro: 'Escreva o valor do orçamento.' }
  if (d.titulo.trim().length < 3) return { ok: false, erro: 'Escreva o título do serviço.' }
  const sinalPct = Math.min(100, Math.max(0, Math.round(d.sinalPct || 0)))

  // Cliente: existente ou cadastro rápido
  let clienteId: string
  if (d.novaCliente) {
    const nome = d.novaCliente.nome.trim()
    if (nome.length < 2) return { ok: false, erro: 'Escreva o nome da cliente.' }
    const [nova] = await db
      .insert(clientes)
      .values({ empresaId, nome: nome.slice(0, 120), nomeBusca: normalizar(nome), telefone: telefoneDigitos(d.novaCliente.telefone) })
      .returning({ id: clientes.id })
    clienteId = nova.id
  } else {
    const [c] = await db.select({ id: clientes.id }).from(clientes).where(and(eq(clientes.id, d.clienteId), eq(clientes.empresaId, empresaId)))
    if (!c) return { ok: false, erro: 'Escolha a cliente.' }
    clienteId = c.id
  }

  const ajustes = await lerAjustes(empresaId)
  const valores = {
    clienteId,
    tipoId: UUID.test(d.tipoId) ? d.tipoId : null,
    titulo: d.titulo.trim().slice(0, 120),
    etapas: d.etapas.slice(0, 3000),
    escopo: d.escopo.trim().slice(0, 300),
    observacoes: d.observacoes.trim().slice(0, 1500) || null,
    valorCentavos,
    sinalPct,
    formasPagamento: d.formasPagamento.trim().slice(0, 200) || ajustes.formasPagamento,
    textoConsignado: d.incluirConsignado ? ajustes.textoConsignado : null,
    calculo: d.calculo,
  }

  if (id) {
    const feito = await db
      .update(orcamentos)
      .set(valores)
      .where(and(eq(orcamentos.id, id), eq(orcamentos.empresaId, empresaId)))
      .returning({ id: orcamentos.id })
    revalidatePath('/painel/orcamentos')
    return feito.length ? { ok: true, id } : { ok: false, erro: 'Orçamento não encontrado.' }
  }

  // Número sequencial no ano; tenta de novo se dois forem criados ao mesmo tempo
  const ano = Number(new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 4))
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const [{ ultimo }] = await db
      .select({ ultimo: max(orcamentos.numero) })
      .from(orcamentos)
      .where(and(eq(orcamentos.empresaId, empresaId), eq(orcamentos.ano, ano)))
    try {
      const [novo] = await db
        .insert(orcamentos)
        .values({ empresaId, ano, numero: (ultimo ?? 0) + 1, ...valores })
        .returning({ id: orcamentos.id })
      revalidatePath('/painel/orcamentos')
      return { ok: true, id: novo.id }
    } catch (err) {
      if (tentativa === 2) throw err
    }
  }
  return { ok: false, erro: 'Não deu para numerar o orçamento. Tente de novo.' }
}

/** Distância da casa da Isa até a cliente (só ida), para a calculadora */
export async function calcularDistancia(clienteId: string, enderecoOutro?: string) {
  let usuario
  try {
    usuario = await exigirConfirmado()
  } catch (err) {
    return { ok: false as const, erro: (err as Error).message }
  }
  const ajustes = await lerAjustes(usuario.empresaId)
  if (!ajustes.cepSaida) return { ok: false as const, erro: 'Falta o CEP de saída nos ajustes do orçamento.' }

  // Coordenadas da saída ficam guardadas depois da primeira vez
  let saida: Coordenadas | null = ajustes.latSaida && ajustes.lonSaida ? { lat: ajustes.latSaida, lon: ajustes.lonSaida, precisao: 'rua' } : null
  if (!saida) {
    saida = await coordenadasDoCep(ajustes.cepSaida)
    if (!saida) return { ok: false as const, erro: 'Não achei o CEP de saída no mapa.' }
    await db.update(ajustesOrcamento).set({ latSaida: saida.lat, lonSaida: saida.lon }).where(eq(ajustesOrcamento.empresaId, usuario.empresaId))
  }

  let destino
  if (enderecoOutro?.trim()) destino = await coordenadasDoTexto(enderecoOutro)
  else {
    const [c] = await db
      .select({ endereco: clientes.endereco, bairro: clientes.bairro, cidade: clientes.cidade })
      .from(clientes)
      .where(and(eq(clientes.id, clienteId), eq(clientes.empresaId, usuario.empresaId)))
    if (!c) return { ok: false as const, erro: 'Cliente não encontrada.' }
    if (!c.endereco && !c.bairro) return { ok: false as const, erro: 'A cliente está sem endereço e sem bairro. Escreva o bairro abaixo.' }
    destino = await coordenadasDoEndereco(c.endereco, c.bairro, c.cidade)
  }
  if (!destino) return { ok: false as const, erro: 'Não achei esse endereço no mapa. Tente só o bairro e a cidade.' }
  const r = await rota(saida, destino).catch(() => null)
  if (!r) return { ok: false as const, erro: 'O mapa não respondeu. Tente de novo ou digite os km.' }
  return { ok: true as const, km: r.km, minutos: r.minutos, precisao: destino.precisao, lugar: destino.nome ?? null, lat: destino.lat, lon: destino.lon }
}

export async function verMargemReal(tipoId: string) {
  const usuario = await exigirConfirmado().catch(() => null)
  if (!usuario) return null
  return margemReal(usuario.empresaId, tipoId)
}

export async function mudarSituacao(id: string, status: 'enviado' | 'nao_fechou' | 'rascunho') {
  const usuario = await exigirConfirmado().catch(() => null)
  if (!usuario) return { ok: false as const, erro: 'Confirme com a digital.' }
  await db
    .update(orcamentos)
    .set({ status, ...(status === 'enviado' ? { enviadoEm: new Date() } : {}) })
    .where(and(eq(orcamentos.id, id), eq(orcamentos.empresaId, usuario.empresaId)))
  revalidatePath(`/painel/orcamentos/${id}`)
  revalidatePath('/painel/orcamentos')
  return { ok: true as const }
}

/** "Virou serviço": marca na agenda com a cliente, o tipo e o valor do orçamento */
export async function virarServico(id: string, dia: string, hora: string) {
  const usuario = await exigirConfirmado().catch(() => null)
  if (!usuario) return { ok: false as const, erro: 'Confirme com a digital.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^\d{2}:\d{2}$/.test(hora)) return { ok: false as const, erro: 'Escolha o dia e a hora.' }
  const [o] = await db.select().from(orcamentos).where(and(eq(orcamentos.id, id), eq(orcamentos.empresaId, usuario.empresaId)))
  if (!o) return { ok: false as const, erro: 'Orçamento não encontrado.' }
  if (o.servicoId) return { ok: true as const, servicoId: o.servicoId }
  const [c] = await db.select({ endereco: clientes.endereco, bairro: clientes.bairro, cidade: clientes.cidade }).from(clientes).where(eq(clientes.id, o.clienteId))
  const [s] = await db
    .insert(servicos)
    .values({
      empresaId: usuario.empresaId,
      clienteId: o.clienteId,
      tipoId: o.tipoId,
      inicio: dataSP(dia, hora),
      valorCentavos: o.valorCentavos,
      endereco: [c?.endereco, c?.bairro, c?.cidade].filter(Boolean).join(', ') || null,
      observacoes: `Do orçamento nº ${o.ano}-${String(o.numero).padStart(3, '0')}`,
    })
    .returning({ id: servicos.id })
  await db.update(orcamentos).set({ status: 'virou_servico', servicoId: s.id }).where(eq(orcamentos.id, id))
  revalidatePath('/painel/orcamentos')
  revalidatePath('/painel/agenda')
  return { ok: true as const, servicoId: s.id }
}
