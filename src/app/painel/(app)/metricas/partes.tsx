// Peças comuns das abas de métricas: cartões de números, barras por dia e tabelas.
import { somarDias } from '../../../../lib/datas'

export const numero = (n: number) => n.toLocaleString('pt-BR')
export const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '–')
export const diaCurto = (dia: string) => dia.split('-').reverse().slice(0, 2).join('/')

/** Todos os dias do período, do mais antigo ao mais novo (ontem incluído) */
export const diasDoPeriodo = (ultimo: string, periodo: number) => Array.from({ length: periodo }, (_, i) => somarDias(ultimo, i - periodo + 1))

export function Cartoes({ itens }: { itens: { titulo: string; valor: string; detalhe?: string }[] }) {
  return (
    <dl className={`mt-6 grid gap-2 ${itens.length === 4 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      {itens.map((c) => (
        <div key={c.titulo} className="rounded-2xl bg-white px-3 py-4 ring-1 ring-pink-100">
          <dt className="text-sm text-gray-500">{c.titulo}</dt>
          <dd className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{c.valor}</dd>
          {c.detalhe && <dd className="mt-0.5 text-sm text-pink-700">{c.detalhe}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function Barras({
  titulo,
  dias,
  descricao,
  legenda,
}: {
  titulo: string
  dias: { dia: string; valor: number | null; forte?: boolean; dica: string }[]
  descricao: string
  legenda?: string
}) {
  const maior = Math.max(1, ...dias.map((d) => d.valor ?? 0))
  return (
    <>
      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">{titulo}</h2>
      <div className="mt-3 flex h-28 items-end gap-px rounded-2xl bg-white p-3 ring-1 ring-pink-100" role="img" aria-label={descricao}>
        {dias.map((d) => (
          <span
            key={d.dia}
            title={d.dica}
            className={`min-w-[2px] flex-1 rounded-sm ${d.valor === null ? 'bg-gray-100' : d.forte ? 'bg-pink-600' : 'bg-pink-300'}`}
            style={{ height: d.valor === null ? '100%' : `${Math.max(2, ((d.valor ?? 0) / maior) * 100)}%` }}
          />
        ))}
      </div>
      {legenda && <p className="mt-1 text-sm text-gray-500">{legenda}</p>}
    </>
  )
}

export function Tabela({ titulo, colunas, linhas, vazio = 'Nada ainda.' }: { titulo: string; colunas: string[]; linhas: (string | number)[][]; vazio?: string }) {
  return (
    <>
      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">{titulo}</h2>
      {linhas.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">{vazio}</p>
      ) : (
        <table className="mt-3 w-full table-fixed overflow-hidden rounded-2xl bg-white text-base ring-1 ring-pink-100">
          <thead>
            <tr className="text-left text-sm text-gray-500">
              {colunas.map((c, i) => (
                <th key={c} className={`px-4 py-3 font-medium ${i ? 'w-24 text-right' : ''}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={String(l[0])} className="border-t border-pink-50">
                {l.map((c, i) => (
                  <td key={i} className={`px-4 py-3 ${i ? 'text-right tabular-nums' : 'break-words text-gray-900'}`}>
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

export function Aviso({ children }: { children: React.ReactNode }) {
  return <p className="mt-6 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">{children}</p>
}
