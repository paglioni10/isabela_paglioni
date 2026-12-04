// Fase 3: o que mandar hoje para as clientes. O painel só prepara o texto;
// quem manda é a Isa, pelo WhatsApp. Cada ocasião aparece uma vez: depois de
// enviada ou pulada, fica registrada em "contatos".
import 'server-only'
import { and, eq, gte, inArray, isNotNull } from 'drizzle-orm'
import { db, schema } from '../db'
import type { ChaveMensagem } from '../db/schema'
import { dataSP, diaCurto, hojeSP, partesSP, somarDias } from './datas'
import { periodicidadePorExtenso } from './historico'

const { clientes, servicos, tiposServico, modelosMensagem, ajustesMensagens, contatos } = schema
const DIA_MS = 86_400_000
/** Até quantos dias depois da data a mensagem ainda aparece (se ela não viu no dia) */
const TOLERANCIA_POS = 14

export const NOMES_MENSAGEM: Record<ChaveMensagem, string> = {
  aniversario: 'Aniversário',
  natal: 'Natal',
  ano_novo: 'Ano Novo',
  dia_maes: 'Dia das Mães',
  dia_mulher: 'Dia da Mulher',
  pos_avaliacao: 'Depois do serviço: avaliação e depoimento',
  pos_casa_nova: 'Um mês depois da mudança',
  reativar: 'Faz tempo: oferecer manutenção',
}

export type Pendencia = {
  chave: ChaveMensagem
  referencia: string
  clienteId: string
  nome: string
  telefone: string | null
  /** Por que está aparecendo (ex.: "Aniversário hoje") */
  motivo: string
  texto: string
}

/** Segundo domingo de maio */
function diaDasMaes(ano: number) {
  const primeiro = new Date(Date.UTC(ano, 4, 1)).getUTCDay() // 0 = domingo
  const dia = 1 + ((7 - primeiro) % 7) + 7
  return `${ano}-05-${String(dia).padStart(2, '0')}`
}

/** Datas comemorativas que valem hoje, com a referência (o ano) de cada uma */
export function datasDoDia(hoje: string): { chave: ChaveMensagem; referencia: string; motivo: string }[] {
  const ano = Number(hoje.slice(0, 4))
  const md = hoje.slice(5)
  const lista: { chave: ChaveMensagem; referencia: string; motivo: string }[] = []
  if (md >= '12-20' && md <= '12-25') lista.push({ chave: 'natal', referencia: String(ano), motivo: md === '12-25' ? 'Natal é hoje' : 'Natal no dia 25' })
  if (md >= '12-29') lista.push({ chave: 'ano_novo', referencia: String(ano + 1), motivo: 'Ano Novo chegando' })
  if (md === '01-01') lista.push({ chave: 'ano_novo', referencia: String(ano), motivo: 'Ano Novo é hoje' })
  if (md >= '03-06' && md <= '03-08') lista.push({ chave: 'dia_mulher', referencia: String(ano), motivo: md === '03-08' ? 'Dia da Mulher é hoje' : 'Dia da Mulher no dia 8' })
  const maes = diaDasMaes(ano)
  if (hoje >= somarDias(maes, -3) && hoje <= maes)
    lista.push({ chave: 'dia_maes', referencia: String(ano), motivo: hoje === maes ? 'Dia das Mães é hoje' : `Dia das Mães no domingo, ${diaCurto(maes)}` })
  return lista
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0]

export async function lerModelosMensagem(empresaId: string) {
  const [modelos, [ajustes]] = await Promise.all([
    db.select().from(modelosMensagem).where(eq(modelosMensagem.empresaId, empresaId)),
    db.select().from(ajustesMensagens).where(eq(ajustesMensagens.empresaId, empresaId)),
  ])
  return { modelos: new Map(modelos.map((m) => [m.chave, m])), linkAvaliacao: ajustes?.linkAvaliacao ?? null }
}

/** Tudo o que está para mandar hoje, já com o texto pronto */
export async function mensagensParaHoje(empresaId: string): Promise<Pendencia[]> {
  const hoje = hojeSP()
  const { modelos, linkAvaliacao } = await lerModelosMensagem(empresaId)
  const ativo = (c: ChaveMensagem) => modelos.get(c)?.ativo ?? false
  const candidatas: Omit<Pendencia, 'texto'>[] = []

  // Todas as clientes com WhatsApp (as datas comemorativas e os aniversários usam)
  const lista = await db
    .select({
      id: clientes.id,
      nome: clientes.nome,
      telefone: clientes.telefone,
      dia: clientes.aniversarioDia,
      mes: clientes.aniversarioMes,
      ehMae: clientes.ehMae,
    })
    .from(clientes)
    .where(and(eq(clientes.empresaId, empresaId), isNotNull(clientes.telefone)))

  // Aniversário: hoje, ou nos 2 dias anteriores se ainda não mandou
  if (ativo('aniversario')) {
    const dias = [0, -1, -2].map((n) => somarDias(hoje, n))
    for (const c of lista) {
      const i = dias.findIndex((d) => Number(d.slice(5, 7)) === c.mes && Number(d.slice(8, 10)) === c.dia)
      if (i >= 0) candidatas.push({ chave: 'aniversario', referencia: dias[i].slice(0, 4), clienteId: c.id, nome: c.nome, telefone: c.telefone, motivo: i === 0 ? 'Aniversário hoje 🎂' : i === 1 ? 'Aniversário foi ontem' : 'Aniversário foi anteontem' })
    }
  }

  // Natal, Ano Novo, Dia da Mulher e Dia das Mães (este só para quem é mãe)
  for (const d of datasDoDia(hoje)) {
    if (!ativo(d.chave)) continue
    for (const c of lista) {
      if (d.chave === 'dia_maes' && !c.ehMae) continue
      candidatas.push({ ...d, clienteId: c.id, nome: c.nome, telefone: c.telefone })
    }
  }

  // Pós-serviço: avaliação alguns dias depois e, na mudança, "como está a casa nova" depois de um mês
  const posAvaliacao = modelos.get('pos_avaliacao')
  const posCasaNova = modelos.get('pos_casa_nova')
  const maiorPrazo = Math.max(posAvaliacao?.diasDepois ?? 0, posCasaNova?.diasDepois ?? 0)
  if (posAvaliacao?.ativo || posCasaNova?.ativo) {
    const feitos = await db
      .select({
        id: servicos.id,
        inicio: servicos.inicio,
        finalizadoEm: servicos.finalizadoEm,
        clienteId: clientes.id,
        nome: clientes.nome,
        telefone: clientes.telefone,
        tipo: tiposServico.nome,
      })
      .from(servicos)
      .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
      .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
      .where(
        and(
          eq(servicos.empresaId, empresaId),
          eq(servicos.status, 'finalizado'),
          gte(servicos.inicio, dataSP(somarDias(hoje, -(maiorPrazo + TOLERANCIA_POS + 30))))
        )
      )
    for (const s of feitos) {
      const feito = partesSP(s.finalizadoEm ?? s.inicio).dia
      const caiu = (dias: number | null) => {
        if (dias === null) return false
        const quando = somarDias(feito, dias)
        return quando <= hoje && quando >= somarDias(hoje, -TOLERANCIA_POS)
      }
      const base = { referencia: s.id, clienteId: s.clienteId, nome: s.nome, telefone: s.telefone }
      if (posAvaliacao?.ativo && caiu(posAvaliacao.diasDepois))
        candidatas.push({ ...base, chave: 'pos_avaliacao', motivo: `${s.tipo ?? 'Serviço'} · feito em ${diaCurto(feito)}` })
      if (posCasaNova?.ativo && /mudan/i.test(s.tipo ?? '') && caiu(posCasaNova.diasDepois))
        candidatas.push({ ...base, chave: 'pos_casa_nova', motivo: `Mudança em ${diaCurto(feito)}` })
    }
  }

  // Reativar: passou da época de voltar (pela periodicidade dela ou pelo tipo do último serviço)
  if (ativo('reativar')) {
    const todos = await db
      .select({
        clienteId: servicos.clienteId,
        inicio: servicos.inicio,
        status: servicos.status,
        retornoDias: tiposServico.retornoDias,
        nome: clientes.nome,
        telefone: clientes.telefone,
      })
      .from(servicos)
      .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
      .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
      .where(and(eq(servicos.empresaId, empresaId), inArray(servicos.status, ['finalizado', 'marcado'])))
    const agora = Date.now()
    for (const doCliente of Map.groupBy(todos, (s) => s.clienteId).values()) {
      if (!doCliente[0].telefone) continue
      // Já tem serviço marcado daqui para frente: não precisa oferecer
      if (doCliente.some((s) => s.status === 'marcado' && s.inicio.getTime() >= agora - DIA_MS)) continue
      const feitos = doCliente.filter((s) => s.status === 'finalizado').sort((a, b) => b.inicio.getTime() - a.inicio.getTime())
      if (feitos.length === 0) continue
      let media: number | null = null
      if (feitos.length >= 2) {
        const intervalos = feitos.slice(0, -1).map((s, i) => (s.inicio.getTime() - feitos[i + 1].inicio.getTime()) / DIA_MS)
        media = Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length)
      }
      const intervalo = media ?? feitos[0].retornoDias
      if (!intervalo) continue
      const ultimo = partesSP(feitos[0].inicio).dia
      const retorno = somarDias(ultimo, intervalo)
      if (retorno > hoje) continue
      candidatas.push({
        chave: 'reativar',
        referencia: retorno,
        clienteId: feitos[0].clienteId,
        nome: feitos[0].nome,
        telefone: feitos[0].telefone,
        motivo: `Último serviço em ${diaCurto(ultimo)}/${ultimo.slice(0, 4)}${media ? `, costuma voltar ${periodicidadePorExtenso(media)}` : ''}`,
      })
    }
  }

  if (candidatas.length === 0) return []

  // Tira o que já foi enviado ou pulado
  const feitas = await db
    .select({ clienteId: contatos.clienteId, chave: contatos.chave, referencia: contatos.referencia })
    .from(contatos)
    .where(and(eq(contatos.empresaId, empresaId), inArray(contatos.clienteId, [...new Set(candidatas.map((c) => c.clienteId))])))
  const ja = new Set(feitas.map((f) => `${f.clienteId}|${f.chave}|${f.referencia}`))

  const ordem: ChaveMensagem[] = ['aniversario', 'pos_avaliacao', 'pos_casa_nova', 'natal', 'ano_novo', 'dia_maes', 'dia_mulher', 'reativar']
  return candidatas
    .filter((c) => !ja.has(`${c.clienteId}|${c.chave}|${c.referencia}`))
    .sort((a, b) => ordem.indexOf(a.chave) - ordem.indexOf(b.chave) || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((c) => ({
      ...c,
      texto: (modelos.get(c.chave)?.texto ?? '')
        // Sem link de avaliação cadastrado, tira a linha que pediria o link
        .split(/\r?\n/)
        .filter((linha) => linkAvaliacao || !linha.includes('{link_avaliacao}'))
        .join('\n')
        .replaceAll('{nome}', primeiroNome(c.nome))
        .replaceAll('{ano}', c.chave === 'ano_novo' ? c.referencia : hoje.slice(0, 4))
        .replaceAll('{link_avaliacao}', linkAvaliacao ?? ''),
    }))
}
