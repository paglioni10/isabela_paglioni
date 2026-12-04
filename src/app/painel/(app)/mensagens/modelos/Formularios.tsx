'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown } from 'lucide-react'
import { salvarLinkAvaliacao, salvarModeloMensagem, type DadosModeloMensagem } from './acoes'

const campo =
  'mt-1 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'

function Salvar({ ocupado, feito }: { ocupado: boolean; feito: boolean }) {
  return (
    <button disabled={ocupado} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-pink-600 px-4 text-base font-semibold text-white disabled:opacity-60">
      {feito && <Check className="h-5 w-5" aria-hidden="true" />}
      {feito ? 'Salvo' : 'Salvar'}
    </button>
  )
}

export function FormLink({ inicial }: { inicial: string }) {
  const router = useRouter()
  const [link, setLink] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState(false)
  const [ocupado, comecar] = useTransition()
  return (
    <form
      className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-pink-100"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          setErro(null)
          const r = await salvarLinkAvaliacao(link)
          if ('erro' in r) return setErro(r.erro)
          setFeito(true)
          router.refresh()
        })
      }}
    >
      <label className="block text-base text-gray-700">
        Link de avaliação do Google
        <input
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => {
            setFeito(false)
            setLink(e.target.value)
          }}
          placeholder="https://g.page/r/..."
          className={campo}
        />
      </label>
      <p className="text-sm text-gray-500">No Perfil da Empresa no Google, toque em &ldquo;Pedir avaliações&rdquo; e copie o link. Ele entra onde estiver {'{link_avaliacao}'}.</p>
      {erro && (
        <p role="alert" className="text-base text-pink-800">
          {erro}
        </p>
      )}
      <Salvar ocupado={ocupado} feito={feito} />
    </form>
  )
}

export function FormModeloMensagem({ id, nome, quando, inicial }: { id: string; nome: string; quando: string; inicial: DadosModeloMensagem }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [d, setD] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState(false)
  const [ocupado, comecar] = useTransition()
  const mudar = (p: Partial<DadosModeloMensagem>) => {
    setFeito(false)
    setD((a) => ({ ...a, ...p }))
  }
  return (
    <div className="rounded-2xl bg-white ring-1 ring-pink-100">
      <button type="button" onClick={() => setAberto(!aberto)} aria-expanded={aberto} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left">
        <span className="flex-1">
          <span className="block text-lg font-semibold text-gray-900">{nome}</span>
          <span className={`block text-sm ${d.ativo ? 'text-gray-500' : 'text-pink-800'}`}>{d.ativo ? quando : 'Desligada: não aparece na lista'}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {aberto && (
        <form
          className="space-y-4 border-t border-pink-50 px-4 pb-4 pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            comecar(async () => {
              setErro(null)
              const r = await salvarModeloMensagem(id, d)
              if ('erro' in r) return setErro(r.erro)
              setFeito(true)
              router.refresh()
            })
          }}
        >
          <label className="block text-base text-gray-700">
            Texto
            <textarea value={d.texto} onChange={(e) => mudar({ texto: e.target.value })} rows={6} className={`${campo} text-base leading-relaxed`} />
          </label>
          {d.diasDepois !== null && (
            <label className="block text-base text-gray-700">
              Quantos dias depois de finalizar
              <input inputMode="numeric" value={d.diasDepois || ''} onChange={(e) => mudar({ diasDepois: Number(e.target.value.replace(/\D/g, '')) || 0 })} className={`${campo} w-28 text-center`} />
            </label>
          )}
          <label className="flex min-h-12 items-center gap-3 text-base text-gray-800">
            <input type="checkbox" checked={d.ativo} onChange={(e) => mudar({ ativo: e.target.checked })} className="h-6 w-6 accent-pink-600" />
            Usar esta mensagem
          </label>
          {erro && (
            <p role="alert" className="text-base text-pink-800">
              {erro}
            </p>
          )}
          <Salvar ocupado={ocupado} feito={feito} />
        </form>
      )}
    </div>
  )
}
