import Link from 'next/link'
import { and, asc, eq, gte } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'

export const dynamic = 'force-dynamic'

// Visitas e cliques no WhatsApp, contados pelo próprio site, sem cookies (ver /api/metricas)

const ORIGENS: Record<string, string> = {
  instagram: 'Instagram',
  google: 'Google',
  direto: 'Acesso direto',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  bing: 'Bing',
  ia: 'ChatGPT e outras IAs',
  outro_site: 'Outros sites',
}
const BOTOES: Record<string, string> = {
  topo: 'Topo da página inicial',
  mudanca: 'Seção de mudança',
  contato_telefone: 'Contato (telefone)',
  contato_botao: 'Contato (botão)',
  flutuante: 'Botão flutuante',
  pagina_mudanca: 'Página de mudança',
  pagina_mudanca_final: 'Página de mudança (fim)',
  pagina_organizacao_residencial: 'Página residencial',
  pagina_organizacao_residencial_final: 'Página residencial (fim)',
  pagina_organizacao_baby: 'Página do bebê',
  pagina_organizacao_baby_final: 'Página do bebê (fim)',
}
const PERIODOS = [7, 30, 90]

const diaSP = (msAtras: number) => new Date(Date.now() - msAtras).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const numero = (n: number) => n.toLocaleString('pt-BR')
const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '–')

function somar(linhas: Record<string, number>[]) {
  const total: Record<string, number> = {}
  for (const l of linhas) for (const [k, v] of Object.entries(l)) total[k] = (total[k] ?? 0) + v
  return total
}

export default async function Metricas({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const usuario = await exigirUsuario()
  const pedido = Number((await searchParams).periodo)
  const periodo = PERIODOS.includes(pedido) ? pedido : 30
  const desde = diaSP((periodo - 1) * 86_400_000)

  const linhas = await db
    .select()
    .from(schema.metricasDia)
    .where(and(eq(schema.metricasDia.empresaId, usuario.empresaId), gte(schema.metricasDia.dia, desde)))
    .orderBy(asc(schema.metricasDia.dia))

  // Todos os dias do período, inclusive os sem visita (barra vazia)
  const porDia = new Map(linhas.map((l) => [l.dia, l]))
  const dias = Array.from({ length: periodo }, (_, i) => {
    const dia = diaSP((periodo - 1 - i) * 86_400_000)
    return { dia, visitas: porDia.get(dia)?.visitas ?? 0, cliques: porDia.get(dia)?.cliques ?? 0 }
  })
  const visitas = linhas.reduce((s, l) => s + l.visitas, 0)
  const cliques = linhas.reduce((s, l) => s + l.cliques, 0)
  const visitasOrigem = somar(linhas.map((l) => l.visitasPorOrigem))
  const cliquesOrigem = somar(linhas.map((l) => l.cliquesPorOrigem))
  const botoes = Object.entries(somar(linhas.map((l) => l.cliquesPorLocal))).sort((a, b) => b[1] - a[1])
  const origens = [...new Set([...Object.keys(visitasOrigem), ...Object.keys(cliquesOrigem)])].sort(
    (a, b) => (visitasOrigem[b] ?? 0) - (visitasOrigem[a] ?? 0)
  )
  const maior = Math.max(1, ...dias.map((d) => d.visitas))

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Visitas do site</h1>
      <p className="mt-2 text-lg text-gray-600">Contadas pelo próprio site, sem cookies. Uma visita é uma aba aberta.</p>

      <nav aria-label="Período" className="mt-5 flex gap-2">
        {PERIODOS.map((p) => (
          <Link
            key={p}
            href={`/painel/metricas?periodo=${p}`}
            aria-current={p === periodo ? 'page' : undefined}
            className={`flex min-h-12 flex-1 items-center justify-center rounded-2xl text-base font-semibold ring-1 ${
              p === periodo ? 'bg-pink-600 text-white ring-pink-600' : 'bg-white text-gray-700 ring-pink-100'
            }`}
          >
            {p} dias
          </Link>
        ))}
      </nav>

      {visitas === 0 && cliques === 0 ? (
        <p className="mt-6 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">
          Ainda não há números neste período. A contagem começou em 24/11/2026.
        </p>
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-3 gap-2">
            {[
              ['Visitas', numero(visitas)],
              ['Cliques no WhatsApp', numero(cliques)],
              ['Visitas que clicaram', pct(cliques, visitas)],
            ].map(([titulo, valor]) => (
              <div key={titulo} className="rounded-2xl bg-white px-3 py-4 ring-1 ring-pink-100">
                <dt className="text-sm text-gray-500">{titulo}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{valor}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Visitas por dia</h2>
          <div className="mt-3 flex h-28 items-end gap-px rounded-2xl bg-white p-3 ring-1 ring-pink-100" role="img" aria-label={`Visitas por dia nos últimos ${periodo} dias`}>
            {dias.map((d) => (
              <span
                key={d.dia}
                title={`${d.dia.split('-').reverse().slice(0, 2).join('/')}: ${d.visitas} visitas, ${d.cliques} cliques`}
                className={`min-w-[2px] flex-1 rounded-sm ${d.cliques > 0 ? 'bg-pink-600' : 'bg-pink-300'}`}
                style={{ height: `${Math.max(2, (d.visitas / maior) * 100)}%` }}
              />
            ))}
          </div>
          <p className="mt-1 text-sm text-gray-500">Rosa forte: dias com clique no WhatsApp.</p>

          <Tabela
            titulo="De onde vieram"
            colunas={['Origem', 'Visitas', 'Cliques']}
            linhas={origens.map((k) => [ORIGENS[k] ?? k, visitasOrigem[k] ?? 0, cliquesOrigem[k] ?? 0])}
          />
          <Tabela titulo="Qual botão foi clicado" colunas={['Botão', 'Cliques']} linhas={botoes.map(([k, v]) => [BOTOES[k] ?? k, v])} />
        </>
      )}

      <p className="mt-8 text-base text-gray-500">
        Para saber quem veio do Instagram, o link da bio é www.isapaglioni.com.br/?origem=instagram. O app do Instagram nem sempre informa de onde
        a pessoa veio.
      </p>
    </section>
  )
}

function Tabela({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: (string | number)[][] }) {
  return (
    <>
      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">{titulo}</h2>
      {linhas.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nada ainda.</p>
      ) : (
        <table className="mt-3 w-full overflow-hidden rounded-2xl bg-white text-base ring-1 ring-pink-100">
          <thead>
            <tr className="text-left text-sm text-gray-500">
              {colunas.map((c, i) => (
                <th key={c} className={`px-4 py-3 font-medium ${i ? 'text-right' : ''}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={String(l[0])} className="border-t border-pink-50">
                {l.map((c, i) => (
                  <td key={i} className={`px-4 py-3 ${i ? 'text-right tabular-nums' : 'text-gray-900'}`}>
                    {typeof c === 'number' ? numero(c) : c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
