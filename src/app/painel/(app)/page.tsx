import Link from 'next/link'
import { and, count, eq, gte, lt, or } from 'drizzle-orm'
import { BarChart3, Cake, CalendarDays, ChevronRight, Instagram, MessageCircle, Wallet } from 'lucide-react'
import { db, schema } from '../../../db'
import { exigirUsuario } from '../../../lib/sessao'
import { servicosEntre } from '../../../lib/agenda'
import { dataSP, diaCurto, diaPorExtenso, hojeSP, horaSP, partesSP, proximoMes, somarDias } from '../../../lib/datas'
import { mensagensParaHoje } from '../../../lib/relacionamento'
import { OfertaDigital } from '../digital'

export const dynamic = 'force-dynamic'

const saudacao = () => {
  const hora = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }))
  return hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
}

const cartao = 'rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100'
const CURTO: Record<string, string> = {
  aniversario: 'aniversário',
  natal: 'Natal',
  ano_novo: 'Ano Novo',
  dia_maes: 'Dia das Mães',
  dia_mulher: 'Dia da Mulher',
  pos_avaliacao: 'pós-serviço',
  pos_casa_nova: 'casa nova',
  reativar: 'clientes para chamar de volta',
}

// Tela "Hoje": o dia da Isa num lugar só
export default async function Hoje() {
  const usuario = await exigirUsuario()
  const { empresaId } = usuario
  const hoje = hojeSP()
  const proximos7 = Array.from({ length: 7 }, (_, i) => somarDias(hoje, i))
  const inicioDoMes = `${hoje.slice(0, 7)}-01`

  const [semana, [{ paraAprovar }], aniversariantes, [{ feitosNoMes }], mensagens] = await Promise.all([
    servicosEntre(empresaId, dataSP(hoje), dataSP(somarDias(hoje, 7))),
    db
      .select({ paraAprovar: count() })
      .from(schema.posts)
      .where(and(eq(schema.posts.empresaId, empresaId), eq(schema.posts.status, 'aguardando'))),
    // Aniversários de hoje até daqui a 6 dias (vira o ano sem problema: compara dia e mês)
    db
      .select({
        id: schema.clientes.id,
        nome: schema.clientes.nome,
        telefone: schema.clientes.telefone,
        dia: schema.clientes.aniversarioDia,
        mes: schema.clientes.aniversarioMes,
      })
      .from(schema.clientes)
      .where(
        and(
          eq(schema.clientes.empresaId, empresaId),
          or(...proximos7.map((d) => and(eq(schema.clientes.aniversarioMes, Number(d.slice(5, 7))), eq(schema.clientes.aniversarioDia, Number(d.slice(8, 10))))))
        )
      ),
    db
      .select({ feitosNoMes: count() })
      .from(schema.servicos)
      .where(
        and(
          eq(schema.servicos.empresaId, empresaId),
          eq(schema.servicos.status, 'finalizado'),
          gte(schema.servicos.inicio, dataSP(inicioDoMes)),
          lt(schema.servicos.inicio, dataSP(proximoMes(inicioDoMes)))
        )
      ),
    mensagensParaHoje(empresaId).catch(() => []),
  ])

  const ativos = semana.filter((s) => s.status !== 'cancelado')
  const deHoje = ativos.filter((s) => partesSP(s.inicio).dia === hoje)
  const depois = ativos.filter((s) => partesSP(s.inicio).dia !== hoje)
  // Ordena os aniversários pela data mais próxima
  const ordem = (a: { dia: number | null; mes: number | null }) =>
    proximos7.indexOf(proximos7.find((d) => Number(d.slice(5, 7)) === a.mes && Number(d.slice(8, 10)) === a.dia) ?? '')
  aniversariantes.sort((a, b) => ordem(a) - ordem(b))

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">
        {saudacao()}, {usuario.nome}
      </h1>
      <p className="mt-1 text-lg text-gray-600 first-letter:uppercase">{diaPorExtenso(hoje)}</p>
      <OfertaDigital />

      {paraAprovar > 0 && (
        <Link href="/painel/instagram" className={`mt-6 flex min-h-16 items-center gap-4 ${cartao} ring-2 ring-pink-300 active:bg-pink-50`}>
          <Instagram className="h-6 w-6 text-pink-700" aria-hidden="true" />
          <span className="flex-1 text-lg font-semibold text-gray-900">
            {paraAprovar} {paraAprovar === 1 ? 'post para aprovar' : 'posts para aprovar'}
          </span>
          <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
        </Link>
      )}

      {mensagens.length > 0 && (
        <Link href="/painel/mensagens" className={`mt-3 flex min-h-16 items-center gap-4 ${cartao} ring-2 ring-green-300 active:bg-green-50`}>
          <MessageCircle className="h-6 w-6 text-green-700" aria-hidden="true" />
          <span className="flex-1">
            <span className="block text-lg font-semibold text-gray-900">
              {mensagens.length} {mensagens.length === 1 ? 'mensagem para mandar' : 'mensagens para mandar'}
            </span>
            <span className="block text-sm text-gray-500">{[...new Set(mensagens.map((m) => CURTO[m.chave]))].join(', ')}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
        </Link>
      )}

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Hoje</h2>
      {deHoje.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum serviço hoje.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {deHoje.map((s) => (
            <li key={s.id}>
              <Link href={`/painel/agenda/${s.id}`} className={`flex min-h-16 gap-4 ${cartao} active:bg-pink-50`}>
                <span className="w-14 shrink-0 text-lg font-semibold tabular-nums text-gray-900">{horaSP(s.inicio)}</span>
                <span className="flex-1">
                  <span className="block text-lg font-semibold text-gray-900">{s.cliente}</span>
                  <span className="block text-base text-gray-500">
                    {[s.tipo, s.bairro, s.status === 'finalizado' ? 'finalizado ✓' : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {depois.length > 0 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Próximos dias</h2>
          <ul className="mt-3 divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
            {depois.map((s) => (
              <li key={s.id}>
                <Link href={`/painel/agenda/${s.id}`} className="flex min-h-14 items-center gap-3 px-5 py-3 active:bg-pink-50">
                  <span className="w-28 shrink-0 whitespace-nowrap text-base tabular-nums text-gray-600">
                    {diaCurto(partesSP(s.inicio).dia)}, {horaSP(s.inicio)}
                  </span>
                  <span className="flex-1 truncate text-lg text-gray-900">{s.cliente}</span>
                  <span className="truncate text-sm text-gray-500">{s.tipo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href="/painel/agenda" className="mt-3 flex min-h-12 items-center gap-2 text-base font-semibold text-pink-700">
        <CalendarDays className="h-5 w-5" aria-hidden="true" />
        Ver a agenda
      </Link>

      {aniversariantes.length > 0 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Aniversários</h2>
          <ul className="mt-3 space-y-2">
            {aniversariantes.map((a) => {
              const ehHoje = a.mes === Number(hoje.slice(5, 7)) && a.dia === Number(hoje.slice(8, 10))
              return (
                <li key={a.id} className={`flex items-center gap-3 ${cartao} ${ehHoje ? 'ring-2 ring-pink-300' : ''}`}>
                  <Cake className="h-6 w-6 shrink-0 text-pink-700" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block text-lg font-semibold text-gray-900">{a.nome}</span>
                    <span className="block text-base text-gray-500">{ehHoje ? 'Hoje!' : `${String(a.dia).padStart(2, '0')}/${String(a.mes).padStart(2, '0')}`}</span>
                  </span>
                  {a.telefone && ehHoje && mensagens.some((m) => m.chave === 'aniversario' && m.clienteId === a.id) && (
                    <Link
                      href="/painel/mensagens"
                      aria-label={`Mandar parabéns para ${a.nome}`}
                      className="flex min-h-12 items-center gap-2 rounded-xl bg-green-700 px-3 text-base font-semibold text-white active:bg-green-800"
                    >
                      <MessageCircle className="h-5 w-5" aria-hidden="true" />
                      Parabéns
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Este mês</h2>
      <div className={`mt-3 ${cartao}`}>
        <p className="text-lg text-gray-900">
          <strong className="text-2xl tabular-nums">{feitosNoMes}</strong> {feitosNoMes === 1 ? 'serviço feito' : 'serviços feitos'}
        </p>
      </div>
      <Link href="/painel/financeiro" className={`mt-3 flex min-h-16 items-center gap-4 ${cartao} active:bg-pink-50`}>
        <Wallet className="h-6 w-6 text-pink-700" aria-hidden="true" />
        <span className="flex-1">
          <span className="block text-lg font-semibold text-gray-900">Financeiro</span>
          <span className="block text-sm text-gray-500">Faturamento, gastos e quanto sobrou (pede a digital)</span>
        </span>
        <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
      </Link>

      <Link href="/painel/metricas" className={`mt-3 flex min-h-16 items-center gap-4 ${cartao} active:bg-pink-50`}>
        <BarChart3 className="h-6 w-6 text-pink-700" aria-hidden="true" />
        <span className="flex-1 text-lg font-semibold text-gray-900">Números do Instagram, site e Google</span>
        <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
      </Link>
    </section>
  )
}
