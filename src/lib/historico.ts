// Histórico de serviços de uma cliente e a periodicidade dela
import 'server-only'
import { and, desc, eq } from 'drizzle-orm'
import { db, schema } from '../db'
import { partesSP, somarDias } from './datas'

const { servicos, tiposServico } = schema
const DIA_MS = 86_400_000

export async function historicoDaCliente(empresaId: string, clienteId: string) {
  const lista = await db
    .select({
      id: servicos.id,
      inicio: servicos.inicio,
      status: servicos.status,
      tipo: tiposServico.nome,
      retornoDias: tiposServico.retornoDias,
    })
    .from(servicos)
    .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
    .where(and(eq(servicos.empresaId, empresaId), eq(servicos.clienteId, clienteId)))
    .orderBy(desc(servicos.inicio))

  const feitos = lista.filter((s) => s.status === 'finalizado')
  const agora = Date.now()
  const proximo = lista.filter((s) => s.status === 'marcado' && s.inicio.getTime() >= agora - DIA_MS).at(-1) ?? null
  const ultimo = feitos[0] ?? null

  // Periodicidade: média de dias entre os serviços feitos (precisa de pelo menos 2)
  let mediaDias: number | null = null
  if (feitos.length >= 2) {
    const intervalos = feitos.slice(0, -1).map((s, i) => (s.inicio.getTime() - feitos[i + 1].inicio.getTime()) / DIA_MS)
    mediaDias = Math.round(intervalos.reduce((a, b) => a + b, 0) / intervalos.length)
  }

  // Quando vale oferecer de novo: pela periodicidade dela ou, se não houver, pelo tipo do último serviço
  const intervalo = mediaDias ?? ultimo?.retornoDias ?? null
  const retorno = ultimo && intervalo && !proximo ? somarDias(partesSP(ultimo.inicio).dia, intervalo) : null

  return { lista, feitos: feitos.length, ultimo, proximo, mediaDias, retorno }
}

/** "a cada 3 meses", "a cada 45 dias" */
export function periodicidadePorExtenso(dias: number) {
  if (dias >= 330) return `a cada ${Math.round(dias / 365) === 1 ? 'ano' : `${Math.round(dias / 365)} anos`}`
  if (dias >= 50) return `a cada ${Math.round(dias / 30)} meses`
  return `a cada ${dias} dias`
}
