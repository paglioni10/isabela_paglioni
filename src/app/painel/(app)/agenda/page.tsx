import Link from 'next/link'
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react'
import { exigirUsuario } from '../../../../lib/sessao'
import { servicosEntre } from '../../../../lib/agenda'
import { dataSP, diaCurto, diaPorExtenso, hojeSP, horaSP, partesSP, somarDias } from '../../../../lib/datas'

export const dynamic = 'force-dynamic'

// Agenda: hoje e os próximos 6 dias. Abre direto, sem digital (opção C).
export default async function Agenda({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const usuario = await exigirUsuario()
  const hoje = hojeSP()
  const pedida = (await searchParams).semana
  // Começa hoje e mostra 7 dias; as setas andam de 7 em 7
  const inicio = pedida && /^\d{4}-\d{2}-\d{2}$/.test(pedida) ? pedida : hoje
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i))

  const lista = await servicosEntre(usuario.empresaId, dataSP(inicio), dataSP(somarDias(inicio, 7)))
  const porDia = Map.groupBy(lista, (s) => partesSP(s.inicio).dia)
  const ehEstaSemana = inicio === hoje

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">Agenda</h1>
        <Link
          href="/painel/agenda/novo"
          className="flex min-h-12 items-center gap-2 rounded-full bg-pink-600 px-4 text-base font-semibold text-white active:bg-pink-700"
        >
          <CalendarPlus className="h-5 w-5" aria-hidden="true" />
          Marcar
        </Link>
      </div>

      <nav aria-label="Semanas" className="mt-5 flex items-center justify-between gap-2">
        <Link
          href={`/painel/agenda?semana=${somarDias(inicio, -7)}`}
          aria-label="Semana anterior"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-white ring-1 ring-pink-100 active:bg-pink-50"
        >
          <ChevronLeft className="h-6 w-6" />
        </Link>
        <div className="text-center">
          <p className="text-lg font-semibold text-gray-900">
            {diaCurto(inicio)} a {diaCurto(somarDias(inicio, 6))}
          </p>
          {!ehEstaSemana && (
            <Link href="/painel/agenda" className="text-base text-pink-700 underline">
              Voltar para hoje
            </Link>
          )}
        </div>
        <Link
          href={`/painel/agenda?semana=${somarDias(inicio, 7)}`}
          aria-label="Próxima semana"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-white ring-1 ring-pink-100 active:bg-pink-50"
        >
          <ChevronRight className="h-6 w-6" />
        </Link>
      </nav>

      <ol className="mt-5 space-y-4">
        {dias.map((dia) => {
          const doDia = porDia.get(dia) ?? []
          const passado = dia < hoje
          return (
            <li key={dia} aria-current={dia === hoje ? 'date' : undefined}>
              <h2 className={`text-base font-semibold first-letter:uppercase ${dia === hoje ? 'text-pink-700' : passado ? 'text-gray-400' : 'text-gray-700'}`}>
                {dia === hoje ? 'Hoje, ' : ''}
                {diaPorExtenso(dia)}
              </h2>
              {doDia.length === 0 ? (
                <p className={`mt-1 text-base ${passado ? 'text-gray-300' : 'text-gray-400'}`}>Livre</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {doDia.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/painel/agenda/${s.id}`}
                        className={`flex min-h-16 gap-4 rounded-2xl bg-white px-4 py-3 ring-1 active:bg-pink-50 ${
                          s.status === 'cancelado' ? 'opacity-50 ring-gray-200' : s.status === 'finalizado' ? 'ring-green-200' : 'ring-pink-100'
                        }`}
                      >
                        <span className="w-14 shrink-0 text-lg font-semibold tabular-nums text-gray-900">{horaSP(s.inicio)}</span>
                        <span className="flex-1">
                          <span className={`block text-lg font-semibold text-gray-900 ${s.status === 'cancelado' ? 'line-through' : ''}`}>{s.cliente}</span>
                          <span className="block text-base text-gray-500">
                            {[s.tipo, s.bairro, s.status === 'finalizado' ? 'finalizado ✓' : s.status === 'cancelado' ? 'cancelado' : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
