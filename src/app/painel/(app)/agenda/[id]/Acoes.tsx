'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarX2, Undo2 } from 'lucide-react'
import { cancelarServico, remarcarServico } from '../acoes'
import { ehFalhaDeRede, guardarPendencia } from '../../pendencias'

// Cancelar (com confirmação) e desfazer o cancelamento
export default function AcoesServico({ id, status }: { id: string; status: string }) {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()

  const executar = (acao: () => Promise<{ ok: boolean; erro?: string }>) =>
    comecar(async () => {
      setErro(null)
      const r = await acao()
      if (!r.ok) setErro(r.erro ?? 'Não deu certo.')
      router.refresh()
    })

  return (
    <div className="mt-3">
      {status === 'marcado' && (
        <button
          disabled={ocupado}
          onClick={() =>
            confirm('Cancelar este serviço?') &&
            executar(async () => {
              try {
                return await cancelarServico(id)
              } catch (err) {
                if (!ehFalhaDeRede(err)) throw err
                // Sem internet: fica guardado e vai quando a internet voltar
                await guardarPendencia({ tipo: 'cancelar', servicoId: id, resumo: 'Cancelar serviço' })
                return { ok: false, erro: 'Sem internet: o cancelamento ficou guardado no celular e vai assim que a internet voltar.' }
              }
            })
          }
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base text-gray-600 active:bg-gray-100 disabled:opacity-60"
        >
          <CalendarX2 className="h-5 w-5" aria-hidden="true" />
          Cancelar serviço
        </button>
      )}
      {status === 'cancelado' && (
        <button
          disabled={ocupado}
          onClick={() => executar(() => remarcarServico(id))}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-base font-semibold text-gray-800 ring-1 ring-gray-300 active:bg-gray-50 disabled:opacity-60"
        >
          <Undo2 className="h-5 w-5" aria-hidden="true" />
          Desfazer cancelamento
        </button>
      )}
      {erro && (
        <p role="alert" className="mt-2 text-base text-pink-800">
          {erro}
        </p>
      )}
    </div>
  )
}
