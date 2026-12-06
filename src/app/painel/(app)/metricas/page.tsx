import Link from 'next/link'
import { exigirUsuario } from '../../../../lib/sessao'
import Instagram from './Instagram'
import Site from './Site'
import Google from './Google'

export const dynamic = 'force-dynamic'

// Métricas em três abas: Instagram (padrão), Site (contador próprio) e Google (Search Console)
const ABAS = { instagram: 'Instagram', site: 'Site', google: 'Google' } as const
type Aba = keyof typeof ABAS
const PERIODOS = [7, 30, 90]

const pilula = (ativa: boolean) =>
  `flex min-h-12 flex-1 items-center justify-center rounded-2xl text-base font-semibold ring-1 ${
    ativa ? 'bg-pink-600 text-white ring-pink-600' : 'bg-white text-gray-700 ring-pink-100'
  }`

export default async function Metricas({ searchParams }: { searchParams: Promise<{ periodo?: string; aba?: string }> }) {
  const usuario = await exigirUsuario()
  const params = await searchParams
  const pedido = Number(params.periodo)
  const periodo = PERIODOS.includes(pedido) ? pedido : 30
  const aba: Aba = params.aba && params.aba in ABAS ? (params.aba as Aba) : 'instagram'
  const endereco = (a: Aba, p: number) => `/painel/metricas?aba=${a}&periodo=${p}`

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Números</h1>

      <nav aria-label="Onde" className="mt-5 flex gap-1 rounded-2xl bg-pink-50 p-1">
        {(Object.keys(ABAS) as Aba[]).map((a) => (
          <Link
            key={a}
            href={endereco(a, periodo)}
            replace
            transitionTypes={['aba']}
            data-tipo="aba"
            aria-current={a === aba ? 'page' : undefined}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-xl text-base font-semibold ${
              a === aba ? 'bg-white text-pink-700 shadow-sm' : 'text-gray-600'
            }`}
          >
            {ABAS[a]}
          </Link>
        ))}
      </nav>

      <nav aria-label="Período" className="mt-3 flex gap-2">
        {PERIODOS.map((p) => (
          <Link
            key={p}
            href={endereco(aba, p)}
            replace
            transitionTypes={['aba']}
            data-tipo="aba"
            aria-current={p === periodo ? 'page' : undefined}
            className={pilula(p === periodo)}
          >
            {p} dias
          </Link>
        ))}
      </nav>

      {aba === 'instagram' && <Instagram empresaId={usuario.empresaId} periodo={periodo} />}
      {aba === 'site' && <Site empresaId={usuario.empresaId} periodo={periodo} />}
      {aba === 'google' && <Google empresaId={usuario.empresaId} periodo={periodo} />}
    </section>
  )
}
