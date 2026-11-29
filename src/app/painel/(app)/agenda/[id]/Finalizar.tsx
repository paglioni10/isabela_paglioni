'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Camera, CheckCircle2, Undo2 } from 'lucide-react'
import { finalizarServico, reabrirServico } from '../finalizar'
import { ehFalhaDeRede, guardarPendencia } from '../../pendencias'

/**
 * Finalizar serviço. Ao finalizar, abre um aviso pedindo fotos e vídeos do
 * trabalho, sem obrigar: dá para enviar depois, a qualquer momento.
 */
export default function Finalizar({ id, status }: { id: string; status: string }) {
  const router = useRouter()
  const janela = useRef<HTMLDialogElement>(null)
  const [aberta, setAberta] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()

  useEffect(() => {
    if (aberta) janela.current?.showModal()
    else janela.current?.close()
  }, [aberta])

  return (
    <>
      {status === 'marcado' && (
        <button
          disabled={ocupado}
          onClick={() =>
            comecar(async () => {
              setErro(null)
              try {
                const r = await finalizarServico(id)
                if ('erro' in r) return setErro(r.erro)
                router.refresh()
              } catch (err) {
                if (!ehFalhaDeRede(err)) return setErro('Não deu certo. Tente de novo.')
                // Sem internet: fica guardado e vai quando a internet voltar
                await guardarPendencia({ tipo: 'finalizar', servicoId: id, resumo: 'Finalizar serviço' })
              }
              setAberta(true)
            })
          }
          className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-green-700 px-6 text-lg font-semibold text-white active:bg-green-800 disabled:opacity-60"
        >
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          Finalizar serviço
        </button>
      )}
      {status === 'finalizado' && (
        <button
          disabled={ocupado}
          onClick={() =>
            comecar(async () => {
              const r = await reabrirServico(id)
              if ('erro' in r) setErro(r.erro)
              router.refresh()
            })
          }
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base text-gray-600 active:bg-gray-100"
        >
          <Undo2 className="h-5 w-5" aria-hidden="true" />
          Desfazer finalização
        </button>
      )}
      {erro && (
        <p role="alert" className="mt-2 text-base text-pink-800">
          {erro}
        </p>
      )}

      <dialog
        ref={janela}
        onClose={() => setAberta(false)}
        aria-labelledby="titulo-finalizado"
        className="m-auto w-[min(92vw,26rem)] rounded-3xl p-0 backdrop:bg-gray-900/50"
      >
        <div className="px-6 pb-6 pt-7 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-green-700" aria-hidden="true" />
          <h2 id="titulo-finalizado" className="mt-3 font-serif text-2xl font-bold text-gray-900">
            Serviço finalizado!
          </h2>
          <p className="mt-2 text-lg text-gray-600">Quer enviar as fotos e os vídeos do trabalho agora? Se preferir, dá para enviar depois.</p>
          <Link
            href={`/painel/fotos?servico=${id}`}
            className="mt-6 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700"
          >
            <Camera className="h-6 w-6" aria-hidden="true" />
            Enviar fotos e vídeos
          </Link>
          <button onClick={() => setAberta(false)} className="mt-2 min-h-12 w-full rounded-2xl text-base text-gray-600 active:bg-gray-100">
            Depois
          </button>
        </div>
      </dialog>
    </>
  )
}
