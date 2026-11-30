'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CircleDollarSign, Plus, Trash2 } from 'lucide-react'
import { marcarRecebido } from '../recebimento'
import { apagarGasto } from '../../gastos/acoes'
import { Valor } from '../../financeiro/Olhinho'

type Gasto = { id: string; valorCentavos: number; dia: string; descricao: string | null; categoria: string | null; comprovante: string | null }

const FORMAS: Record<string, string> = { pix: 'Pix', dinheiro: 'Dinheiro', cartao: 'Cartão', transferencia: 'Transferência', outro: 'Outro' }

/** Dinheiro do serviço: valor combinado, recebimento, gastos e o que sobrou. Só aparece com a digital. */
export default function Dinheiro({
  servicoId,
  valorCentavos,
  recebidoEm,
  formaPagamento,
  gastos,
}: {
  servicoId: string
  valorCentavos: number | null
  recebidoEm: string | null
  formaPagamento: string | null
  gastos: Gasto[]
}) {
  const router = useRouter()
  const [escolhendo, setEscolhendo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  const totalGastos = gastos.reduce((s, g) => s + g.valorCentavos, 0)
  const sobra = valorCentavos !== null ? valorCentavos - totalGastos : null

  const executar = (acao: () => Promise<{ ok: boolean; erro?: string }>) =>
    comecar(async () => {
      setErro(null)
      const r = await acao()
      if (!r.ok) setErro(r.erro ?? 'Não deu certo.')
      setEscolhendo(false)
      router.refresh()
    })

  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-gray-900">
        <CircleDollarSign className="h-6 w-6 text-pink-700" aria-hidden="true" />
        Dinheiro
      </h2>
      <div className="mt-3 divide-y divide-pink-50 rounded-2xl bg-white ring-1 ring-pink-100">
        <div className="flex items-center justify-between px-5 py-3">
          <span className="text-base text-gray-600">Valor combinado</span>
          <span className="text-lg font-semibold tabular-nums text-gray-900">{valorCentavos !== null ? <Valor centavos={valorCentavos} /> : '—'}</span>
        </div>

        <div className="px-5 py-3">
          {recebidoEm ? (
            <div className="flex items-center justify-between gap-3">
              <span className="text-base text-green-800">
                ✓ Recebido em {new Date(recebidoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
                {formaPagamento ? ` · ${FORMAS[formaPagamento]}` : ''}
              </span>
              <button
                disabled={ocupado}
                onClick={() => confirm('Marcar como ainda não recebido?') && executar(() => marcarRecebido(servicoId, null))}
                className="text-sm text-gray-500 underline"
              >
                Desfazer
              </button>
            </div>
          ) : escolhendo ? (
            <div>
              <p className="text-base font-semibold text-gray-800">Como ela pagou?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(FORMAS).map(([valor, nome]) => (
                  <button
                    key={valor}
                    disabled={ocupado}
                    onClick={() => executar(() => marcarRecebido(servicoId, valor))}
                    className="min-h-12 rounded-full bg-pink-50 px-4 text-base font-semibold text-pink-900 active:bg-pink-100"
                  >
                    {nome}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="text-base text-amber-800">A receber</span>
              <button onClick={() => setEscolhendo(true)} className="min-h-11 rounded-xl bg-green-700 px-4 text-base font-semibold text-white">
                Recebi
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3">
          <div className="flex items-center justify-between">
            <span className="text-base text-gray-600">Gastos</span>
            <span className="text-lg tabular-nums text-gray-900">
              <Valor centavos={totalGastos} />
            </span>
          </div>
          {gastos.length > 0 && (
            <ul className="mt-2 space-y-1">
              {gastos.map((g) => (
                <li key={g.id} className="flex items-center gap-2 text-base text-gray-700">
                  <span className="flex-1">
                    {g.categoria ?? 'Outros'}
                    {g.descricao ? ` · ${g.descricao}` : ''}
                    {g.comprovante && (
                      <a href={g.comprovante} target="_blank" rel="noreferrer" className="ml-1 text-pink-700 underline" aria-label="Ver comprovante">
                        📎
                      </a>
                    )}
                  </span>
                  <span className="tabular-nums">
                    <Valor centavos={g.valorCentavos} />
                  </span>
                  <button
                    aria-label={`Apagar gasto ${g.categoria ?? ''}`}
                    disabled={ocupado}
                    onClick={() => confirm('Apagar este gasto?') && executar(() => apagarGasto(g.id))}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-gray-400 active:bg-pink-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link href={`/painel/gastos/novo?servico=${servicoId}`} className="mt-2 flex min-h-11 items-center gap-2 text-base font-semibold text-pink-700">
            <Plus className="h-5 w-5" aria-hidden="true" />
            Lançar gasto deste serviço
          </Link>
        </div>

        {sobra !== null && (
          <div className="flex items-center justify-between px-5 py-3">
            <span className="text-base font-semibold text-gray-800">Sobrou</span>
            <span className={`text-xl font-bold tabular-nums ${sobra >= 0 ? 'text-green-800' : 'text-pink-800'}`}>
              <Valor centavos={sobra} />
            </span>
          </div>
        )}
      </div>
      {erro && (
        <p role="alert" className="mt-2 text-base text-pink-800">
          {erro}
        </p>
      )}
    </section>
  )
}
