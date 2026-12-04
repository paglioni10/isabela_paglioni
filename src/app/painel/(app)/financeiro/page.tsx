import Link from 'next/link'
import { and, asc, desc, eq, gte, isNotNull, isNull, lt } from 'drizzle-orm'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { dataSP, diaCurto, hojeSP, partesSP, proximoMes } from '../../../../lib/datas'
import ConfirmarDigital from '../AreaProtegida'
import { BotaoOlhinho, Valor } from './Olhinho'

export const dynamic = 'force-dynamic'

const { servicos, gastos, clientes, tiposServico, categoriasGasto } = schema
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const mesAnterior = (mes: string) => {
  const [a, m] = mes.split('-').map(Number)
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
}
const pct = (parte: number, todo: number) => (todo > 0 ? `${Math.round((parte / todo) * 100)}%` : '–')
const cartao = 'rounded-2xl bg-white ring-1 ring-pink-100'

// Financeiro do mês: o que entrou, o que saiu e quanto sobrou por tipo de serviço.
// Conta os serviços FINALIZADOS no mês (pela data do serviço) e os gastos pelo dia do gasto.
export default async function Financeiro({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Financeiro" volta="/painel/financeiro" />
  const { empresaId } = usuario

  const pedido = (await searchParams).mes
  const mes = pedido && /^\d{4}-\d{2}$/.test(pedido) ? pedido : hojeSP().slice(0, 7)
  const de = dataSP(`${mes}-01`)
  const ate = dataSP(proximoMes(`${mes}-01`))
  const [ano, numMes] = mes.split('-').map(Number)

  const [feitos, gastosDoMes, aReceber] = await Promise.all([
    db
      .select({
        id: servicos.id,
        inicio: servicos.inicio,
        valor: servicos.valorCentavos,
        recebidoEm: servicos.recebidoEm,
        tipo: tiposServico.nome,
        cliente: clientes.nome,
      })
      .from(servicos)
      .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
      .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
      .where(and(eq(servicos.empresaId, empresaId), eq(servicos.status, 'finalizado'), gte(servicos.inicio, de), lt(servicos.inicio, ate))),
    db
      .select({
        id: gastos.id,
        valor: gastos.valorCentavos,
        dia: gastos.dia,
        descricao: gastos.descricao,
        servicoId: gastos.servicoId,
        categoria: categoriasGasto.nome,
      })
      .from(gastos)
      .leftJoin(categoriasGasto, eq(categoriasGasto.id, gastos.categoriaId))
      .where(and(eq(gastos.empresaId, empresaId), gte(gastos.dia, `${mes}-01`), lt(gastos.dia, proximoMes(`${mes}-01`))))
      .orderBy(desc(gastos.dia)),
    // Quem ainda não pagou (qualquer mês)
    db
      .select({ id: servicos.id, inicio: servicos.inicio, valor: servicos.valorCentavos, cliente: clientes.nome, tipo: tiposServico.nome })
      .from(servicos)
      .innerJoin(clientes, eq(clientes.id, servicos.clienteId))
      .leftJoin(tiposServico, eq(tiposServico.id, servicos.tipoId))
      .where(and(eq(servicos.empresaId, empresaId), eq(servicos.status, 'finalizado'), isNull(servicos.recebidoEm), isNotNull(servicos.valorCentavos)))
      .orderBy(asc(servicos.inicio)),
  ])

  // Gastos ligados a serviços deste mês, mesmo que lançados em outro mês (para a margem por tipo)
  const idsFeitos = feitos.map((s) => s.id)
  const gastosDosServicos = idsFeitos.length
    ? await db
        .select({ servicoId: gastos.servicoId, valor: gastos.valorCentavos })
        .from(gastos)
        .where(eq(gastos.empresaId, empresaId))
        .then((todos) => todos.filter((g) => g.servicoId && idsFeitos.includes(g.servicoId)))
    : []

  const faturamento = feitos.reduce((s, x) => s + (x.valor ?? 0), 0)
  const recebido = feitos.filter((x) => x.recebidoEm).reduce((s, x) => s + (x.valor ?? 0), 0)
  const totalGastos = gastosDoMes.reduce((s, g) => s + g.valor, 0)
  const lucro = faturamento - totalGastos
  const semValor = feitos.filter((x) => x.valor === null).length

  // Margem por tipo de serviço
  const porTipo = new Map<string, { servicos: number; receita: number; gastos: number }>()
  for (const s of feitos) {
    const t = porTipo.get(s.tipo ?? 'Sem tipo') ?? { servicos: 0, receita: 0, gastos: 0 }
    t.servicos++
    t.receita += s.valor ?? 0
    t.gastos += gastosDosServicos.filter((g) => g.servicoId === s.id).reduce((a, g) => a + g.valor, 0)
    porTipo.set(s.tipo ?? 'Sem tipo', t)
  }
  const tipos = [...porTipo.entries()].sort((a, b) => b[1].receita - a[1].receita)

  // Gastos por categoria
  const porCategoria = new Map<string, number>()
  for (const g of gastosDoMes) porCategoria.set(g.categoria ?? 'Outros', (porCategoria.get(g.categoria ?? 'Outros') ?? 0) + g.valor)
  const categorias = [...porCategoria.entries()].sort((a, b) => b[1] - a[1])
  const gerais = gastosDoMes.filter((g) => !g.servicoId).reduce((s, g) => s + g.valor, 0)

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">Financeiro</h1>
        <div className="flex gap-2">
          <BotaoOlhinho />
          <Link
            href="/painel/gastos/novo"
            aria-label="Lançar gasto"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-pink-600 text-white active:bg-pink-700"
          >
            <Plus className="h-6 w-6" />
          </Link>
        </div>
      </div>

      <nav aria-label="Meses" className="mt-5 flex items-center justify-between gap-2">
        <Link href={`/painel/financeiro?mes=${mesAnterior(mes)}`} aria-label="Mês anterior" className="flex h-12 w-12 items-center justify-center rounded-full bg-white ring-1 ring-pink-100">
          <ChevronLeft className="h-6 w-6" />
        </Link>
        <p className="text-lg font-semibold text-gray-900 first-letter:uppercase">
          {MESES[numMes - 1]} de {ano}
        </p>
        <Link href={`/painel/financeiro?mes=${proximoMes(`${mes}-01`).slice(0, 7)}`} aria-label="Próximo mês" className="flex h-12 w-12 items-center justify-center rounded-full bg-white ring-1 ring-pink-100">
          <ChevronRight className="h-6 w-6" />
        </Link>
      </nav>
      <Link href="/painel/orcamentos" className="mt-3 flex min-h-12 items-center justify-between rounded-2xl bg-white px-5 text-base font-semibold text-pink-800 ring-1 ring-pink-100 active:bg-pink-50">
        Orçamentos
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </Link>

      <dl className="mt-5 grid grid-cols-2 gap-2">
        {[
          ['Faturamento', faturamento, `${feitos.length} ${feitos.length === 1 ? 'serviço' : 'serviços'}`],
          ['Gastos', totalGastos, `${gastosDoMes.length} ${gastosDoMes.length === 1 ? 'lançamento' : 'lançamentos'}`],
          ['Recebido', recebido, `a receber: ${(faturamento - recebido) / 100 > 0 ? '' : 'nada'}`],
          ['Lucro', lucro, faturamento ? `margem de ${pct(lucro, faturamento)}` : ''],
        ].map(([titulo, valor, extra]) => (
          <div key={titulo as string} className={`${cartao} px-4 py-4 ${titulo === 'Lucro' ? 'ring-2 ring-green-200' : ''}`}>
            <dt className="text-sm text-gray-500">{titulo}</dt>
            <dd className={`mt-1 text-2xl font-semibold tabular-nums ${titulo === 'Lucro' && (valor as number) < 0 ? 'text-pink-800' : 'text-gray-900'}`}>
              <Valor centavos={valor as number} />
            </dd>
            {titulo === 'Recebido' ? (
              <p className="text-sm text-gray-500">
                a receber: <Valor centavos={faturamento - recebido} />
              </p>
            ) : (
              <p className="text-sm text-gray-500">{extra as string}</p>
            )}
          </div>
        ))}
      </dl>
      {semValor > 0 && (
        <p className="mt-2 text-base text-amber-800">
          {semValor} {semValor === 1 ? 'serviço finalizado está' : 'serviços finalizados estão'} sem valor combinado e não entra{semValor === 1 ? '' : 'm'} no faturamento.
        </p>
      )}

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Por tipo de serviço</h2>
      {tipos.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum serviço finalizado neste mês.</p>
      ) : (
        <ul className={`mt-3 divide-y divide-pink-50 ${cartao}`}>
          {tipos.map(([nome, t]) => (
            <li key={nome} className="px-5 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-semibold text-gray-900">{nome}</span>
                <span className="text-lg tabular-nums text-gray-900">
                  <Valor centavos={t.receita} />
                </span>
              </div>
              <p className="text-base text-gray-600">
                {t.servicos} {t.servicos === 1 ? 'serviço' : 'serviços'} · gastos <Valor centavos={t.gastos} /> · sobrou{' '}
                <strong className={t.receita - t.gastos >= 0 ? 'text-green-800' : 'text-pink-800'}>
                  <Valor centavos={t.receita - t.gastos} /> ({pct(t.receita - t.gastos, t.receita)})
                </strong>
              </p>
            </li>
          ))}
        </ul>
      )}
      {gerais > 0 && (
        <p className="mt-2 text-base text-gray-600">
          Fora isso, gastos gerais (sem serviço) no mês: <Valor centavos={gerais} />.
        </p>
      )}

      {categorias.length > 0 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Gastos por categoria</h2>
          <ul className={`mt-3 divide-y divide-pink-50 ${cartao}`}>
            {categorias.map(([nome, valor]) => (
              <li key={nome} className="flex items-center gap-3 px-5 py-3">
                <span className="flex-1 text-lg text-gray-900">{nome}</span>
                <span className="w-12 text-right text-sm text-gray-500">{pct(valor, totalGastos)}</span>
                <span className="text-lg tabular-nums text-gray-900">
                  <Valor centavos={valor} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {aReceber.length > 0 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Ainda não pagaram</h2>
          <ul className={`mt-3 divide-y divide-pink-50 ${cartao}`}>
            {aReceber.map((s) => (
              <li key={s.id}>
                <Link href={`/painel/agenda/${s.id}`} className="flex min-h-14 items-center gap-3 px-5 py-3 active:bg-pink-50">
                  <span className="w-14 shrink-0 text-base tabular-nums text-gray-600">{diaCurto(partesSP(s.inicio).dia)}</span>
                  <span className="flex-1">
                    <span className="block text-lg text-gray-900">{s.cliente}</span>
                    {s.tipo && <span className="block text-sm text-gray-500">{s.tipo}</span>}
                  </span>
                  <span className="text-lg tabular-nums text-amber-800">
                    <Valor centavos={s.valor ?? 0} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Gastos do mês</h2>
      {gastosDoMes.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum gasto lançado neste mês.</p>
      ) : (
        <ul className={`mt-3 divide-y divide-pink-50 ${cartao}`}>
          {gastosDoMes.map((g) => {
            const conteudo = (
              <>
                <span className="w-14 shrink-0 text-base tabular-nums text-gray-600">{diaCurto(String(g.dia))}</span>
                <span className="flex-1">
                  <span className="block text-lg text-gray-900">{g.categoria ?? 'Outros'}</span>
                  {(g.descricao || !g.servicoId) && <span className="block text-sm text-gray-500">{g.descricao ?? 'gasto geral'}</span>}
                </span>
                <span className="text-lg tabular-nums text-gray-900">
                  <Valor centavos={g.valor} />
                </span>
              </>
            )
            return (
              <li key={g.id}>
                {g.servicoId ? (
                  <Link href={`/painel/agenda/${g.servicoId}`} className="flex min-h-14 items-center gap-3 px-5 py-3 active:bg-pink-50">
                    {conteudo}
                  </Link>
                ) : (
                  <div className="flex min-h-14 items-center gap-3 px-5 py-3">{conteudo}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
