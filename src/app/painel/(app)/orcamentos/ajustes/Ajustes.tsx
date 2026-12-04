'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ChevronDown } from 'lucide-react'
import { salvarAjustes, salvarModelo, type DadosAjustes, type DadosModelo } from './acoes'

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

export function FormAjustes({ inicial }: { inicial: DadosAjustes }) {
  const router = useRouter()
  const [d, setD] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState(false)
  const [ocupado, comecar] = useTransition()
  const mudar = (p: Partial<DadosAjustes>) => {
    setFeito(false)
    setD((a) => ({ ...a, ...p }))
  }
  return (
    <form
      className="space-y-4 rounded-2xl bg-white p-4 ring-1 ring-pink-100"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          setErro(null)
          const r = await salvarAjustes(d)
          if ('erro' in r) return setErro(r.erro)
          setFeito(true)
          router.refresh()
        })
      }}
    >
      <p className="text-sm font-semibold uppercase tracking-wide text-amber-800">Calculadora (só você vê)</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-base text-gray-700">
          Hora de serviço (R$)
          <input inputMode="decimal" value={d.horaBase} onChange={(e) => mudar({ horaBase: e.target.value })} className={campo} />
        </label>
        <label className="block text-base text-gray-700">
          Diária da assistente (R$)
          <input inputMode="decimal" value={d.diaria} onChange={(e) => mudar({ diaria: e.target.value })} placeholder="quanto você paga" className={campo} />
        </label>
        <label className="block text-base text-gray-700">
          Carro: R$ por km
          <input inputMode="decimal" value={d.kmCarro} onChange={(e) => mudar({ kmCarro: e.target.value })} className={campo} />
        </label>
        <label className="block text-base text-gray-700">
          Uber: R$ por km
          <input inputMode="decimal" value={d.kmUber} onChange={(e) => mudar({ kmUber: e.target.value })} className={campo} />
        </label>
      </div>
      <label className="block text-base text-gray-700">
        CEP de onde você sai
        <input inputMode="numeric" value={d.cepSaida} onChange={(e) => mudar({ cepSaida: e.target.value })} placeholder="00000-000" className={campo} />
      </label>

      <p className="pt-2 text-sm font-semibold uppercase tracking-wide text-pink-700">No PDF</p>
      <div className="grid grid-cols-[6rem_1fr] gap-3">
        <label className="block text-base text-gray-700">
          Sinal %
          <input inputMode="numeric" value={d.sinalPct || ''} onChange={(e) => mudar({ sinalPct: Number(e.target.value.replace(/\D/g, '')) || 0 })} className={`${campo} text-center`} />
        </label>
        <label className="block text-base text-gray-700">
          Formas de pagamento
          <input value={d.formasPagamento} onChange={(e) => mudar({ formasPagamento: e.target.value })} className={campo} />
        </label>
      </div>
      <label className="block text-base text-gray-700">
        Nota dos organizadores em consignado
        <textarea value={d.textoConsignado} onChange={(e) => mudar({ textoConsignado: e.target.value })} rows={3} className={campo} />
      </label>
      <label className="block text-base text-gray-700">
        Assinatura
        <input value={d.assinatura} onChange={(e) => mudar({ assinatura: e.target.value })} className={campo} />
      </label>
      {erro && (
        <p role="alert" className="text-base text-pink-800">
          {erro}
        </p>
      )}
      <Salvar ocupado={ocupado} feito={feito} />
    </form>
  )
}

export function FormModelo({ id, tipo, inicial }: { id: string; tipo: string; inicial: DadosModelo }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [d, setD] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState(false)
  const [ocupado, comecar] = useTransition()
  const mudar = (p: Partial<DadosModelo>) => {
    setFeito(false)
    setD((a) => ({ ...a, ...p }))
  }
  return (
    <div className="rounded-2xl bg-white ring-1 ring-pink-100">
      <button type="button" onClick={() => setAberto(!aberto)} aria-expanded={aberto} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
        <span className="flex-1">
          <span className="block text-lg font-semibold text-gray-900">{tipo}</span>
          <span className="block text-sm text-gray-500">{d.titulo}</span>
        </span>
        <ChevronDown className={`h-5 w-5 transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {aberto && (
        <form
          className="space-y-4 border-t border-pink-50 px-4 pb-4 pt-3"
          onSubmit={(e) => {
            e.preventDefault()
            comecar(async () => {
              setErro(null)
              const r = await salvarModelo(id, d)
              if ('erro' in r) return setErro(r.erro)
              setFeito(true)
              router.refresh()
            })
          }}
        >
          <label className="block text-base text-gray-700">
            Título
            <input value={d.titulo} onChange={(e) => mudar({ titulo: e.target.value })} className={campo} />
          </label>
          <label className="block text-base text-gray-700">
            Etapas do trabalho (uma por linha)
            <textarea value={d.etapas} onChange={(e) => mudar({ etapas: e.target.value })} rows={7} className={`${campo} leading-relaxed`} />
          </label>
          <label className="block text-base text-gray-700">
            Escopo
            <input value={d.escopo} onChange={(e) => mudar({ escopo: e.target.value })} className={campo} />
          </label>
          <label className="block text-base text-gray-700">
            Observações padrão (opcional)
            <textarea value={d.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} rows={2} className={campo} />
          </label>
          <fieldset>
            <legend className="text-base text-gray-700">Sugestão para a calculadora</legend>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {(
                [
                  ['dias', 'Dias'],
                  ['horasPorDia', 'Horas/dia'],
                  ['pessoas', 'Pessoas'],
                ] as const
              ).map(([k, nome]) => (
                <label key={k} className="block text-sm text-gray-600">
                  {nome}
                  <input inputMode="numeric" value={d[k] || ''} onChange={(e) => mudar({ [k]: Number(e.target.value.replace(/\D/g, '')) || 0 })} className={`${campo} text-center`} />
                </label>
              ))}
            </div>
          </fieldset>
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
