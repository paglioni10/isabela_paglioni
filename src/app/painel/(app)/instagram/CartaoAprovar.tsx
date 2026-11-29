'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AtSign, Check, MessageSquareText, Pencil } from 'lucide-react'
import { aprovar, pedirAjuste, salvarLegenda } from './acoes'
import Midias from './Midias'
import type { MidiaDoPost } from '../../../../lib/posts'

type Props = {
  id: string
  formato: string
  quando: string
  legenda: string
  motivo: string | null
  marcacoes: string[]
  collab: boolean
  ehStory: boolean
  midias: MidiaDoPost[]
}

const botao = 'flex min-h-14 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-3 text-lg font-semibold disabled:opacity-60'

export default function CartaoAprovar(p: Props) {
  const router = useRouter()
  const [legenda, setLegenda] = useState(p.legenda)
  const [editando, setEditando] = useState(false)
  const [pedindo, setPedindo] = useState(false)
  const [pedido, setPedido] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  const mudou = legenda !== p.legenda

  const executar = (acao: () => Promise<{ ok: boolean; erro?: string }>, sucesso: string) =>
    comecar(async () => {
      setErro(null)
      const r = await acao()
      if (!r.ok) {
        setErro(r.erro ?? 'Não deu certo.')
        router.refresh()
        return
      }
      setFeito(sucesso)
      router.refresh()
    })

  if (feito)
    return (
      <article className="rounded-3xl bg-white px-5 py-6 text-center ring-1 ring-pink-100">
        <Check className="mx-auto h-8 w-8 text-green-700" aria-hidden="true" />
        <p className="mt-2 text-lg font-semibold text-gray-900">{feito}</p>
      </article>
    )

  return (
    <article className="overflow-hidden rounded-3xl bg-white ring-1 ring-pink-100">
      <Midias midias={p.midias} />

      <div className="space-y-4 px-5 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-pink-50 px-3 py-1 text-sm font-semibold text-pink-800">{p.formato}</span>
          <span className="text-base text-gray-600">{p.quando}</span>
        </div>

        {p.marcacoes.length > 0 && (
          <p className="flex items-start gap-2 rounded-2xl bg-pink-50/60 px-4 py-3 text-base text-gray-800">
            <AtSign className="mt-0.5 h-5 w-5 shrink-0 text-pink-700" aria-hidden="true" />
            <span>
              <strong>Marca:</strong> {p.marcacoes.map((m) => '@' + m).join(', ')}
              {p.collab && !p.ehStory ? ' · com convite de colaboração (o post aparece também no perfil dela)' : ''}
            </span>
          </p>
        )}

        {editando ? (
          <div>
            <label htmlFor={`legenda-${p.id}`} className="text-base font-semibold text-gray-800">
              Legenda
            </label>
            <textarea
              id={`legenda-${p.id}`}
              value={legenda}
              onChange={(e) => setLegenda(e.target.value)}
              rows={12}
              maxLength={2200}
              autoFocus
              className="mt-2 w-full rounded-2xl border border-pink-200 px-4 py-3 text-lg leading-relaxed focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200"
            />
            <div className="mt-2 flex gap-2">
              <button
                className="min-h-12 flex-1 rounded-2xl text-base text-gray-600 active:bg-gray-100"
                onClick={() => {
                  setLegenda(p.legenda)
                  setEditando(false)
                }}
              >
                Cancelar
              </button>
              <button
                disabled={!mudou || ocupado}
                className="min-h-12 flex-1 rounded-2xl bg-pink-600 text-base font-semibold text-white disabled:opacity-50"
                onClick={() =>
                  comecar(async () => {
                    const r = await salvarLegenda(p.id, legenda)
                    if (r.ok) setEditando(false)
                    else setErro('erro' in r ? r.erro : 'Não deu certo.')
                  })
                }
              >
                Salvar legenda
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="whitespace-pre-wrap text-lg leading-relaxed text-gray-900">{legenda || 'Post sem legenda'}</p>
            {!p.ehStory && (
              <button onClick={() => setEditando(true)} className="mt-2 flex min-h-12 items-center gap-2 rounded-xl px-1 text-base font-semibold text-pink-700 active:bg-pink-50">
                <Pencil className="h-5 w-5" aria-hidden="true" />
                Editar legenda
              </button>
            )}
          </div>
        )}

        {p.motivo && (
          <div className="rounded-2xl border border-gray-200 px-4 py-3">
            <p className="text-base font-semibold text-gray-800">Por que este post</p>
            <p className="mt-1 whitespace-pre-wrap text-base text-gray-600">{p.motivo}</p>
          </div>
        )}

        {pedindo && (
          <div>
            <label htmlFor={`pedido-${p.id}`} className="text-base font-semibold text-gray-800">
              O que você quer mudar?
            </label>
            <textarea
              id={`pedido-${p.id}`}
              value={pedido}
              onChange={(e) => setPedido(e.target.value)}
              rows={4}
              autoFocus
              placeholder="Ex.: troca a segunda foto, prefiro a do closet aberto"
              className="mt-2 w-full rounded-2xl border border-pink-200 px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200"
            />
          </div>
        )}

        {erro && (
          <p role="alert" className="text-base text-pink-800">
            {erro}
          </p>
        )}

        <div className="flex gap-3">
          {pedindo ? (
            <>
              <button className={`${botao} text-gray-700 ring-1 ring-gray-300`} onClick={() => setPedindo(false)} disabled={ocupado}>
                Voltar
              </button>
              <button
                className={`${botao} bg-amber-500 text-white`}
                disabled={!pedido.trim() || ocupado}
                onClick={() => executar(() => pedirAjuste(p.id, pedido, mudou ? legenda : undefined), 'Pedido enviado para a equipe')}
              >
                Enviar pedido
              </button>
            </>
          ) : (
            <>
              <button className={`${botao} text-gray-800 ring-1 ring-gray-300`} disabled={ocupado || editando} onClick={() => setPedindo(true)}>
                <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                Pedir ajuste
              </button>
              <button
                className={`${botao} bg-green-700 text-white active:bg-green-800`}
                disabled={ocupado || editando}
                onClick={() => executar(() => aprovar(p.id), 'Aprovado! Vai sair no horário marcado.')}
              >
                <Check className="h-5 w-5" aria-hidden="true" />
                Aprovar
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
