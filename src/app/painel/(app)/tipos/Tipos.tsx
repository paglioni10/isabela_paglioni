'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus } from 'lucide-react'
import { alternarTipo, moverTipo, salvarTipo } from './acoes'

type Tipo = { id: string; nome: string; retornoDias: number | null; ativo: boolean }

const campo =
  'w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'

function Formulario({ tipo, aoTerminar }: { tipo: Tipo | null; aoTerminar: () => void }) {
  const router = useRouter()
  const [nome, setNome] = useState(tipo?.nome ?? '')
  const [retorno, setRetorno] = useState(tipo?.retornoDias ? String(tipo.retornoDias) : '')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  return (
    <form
      className="space-y-3 rounded-2xl bg-white p-4 ring-2 ring-pink-300"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          const r = await salvarTipo(tipo?.id ?? null, nome, retorno)
          if ('erro' in r) return setErro(r.erro)
          router.refresh()
          aoTerminar()
        })
      }}
    >
      <label className="block">
        <span className="text-base font-semibold text-gray-900">Nome</span>
        <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus className={`${campo} mt-1`} />
      </label>
      <label className="block">
        <span className="text-base font-semibold text-gray-900">Oferecer de novo depois de quantos dias?</span>
        <input
          inputMode="numeric"
          value={retorno}
          onChange={(e) => setRetorno(e.target.value.replace(/\D/g, ''))}
          placeholder="Ex.: 180 (vazio = não sugerir)"
          className={`${campo} mt-1`}
        />
        <span className="mt-1 block text-sm text-gray-500">Usado na ficha da cliente para lembrar de oferecer manutenção.</span>
      </label>
      {erro && (
        <p role="alert" className="text-base text-pink-800">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={aoTerminar} className="min-h-12 flex-1 rounded-2xl text-base text-gray-600 active:bg-gray-100">
          Cancelar
        </button>
        <button disabled={ocupado} className="min-h-12 flex-1 rounded-2xl bg-pink-600 text-base font-semibold text-white disabled:opacity-60">
          Salvar
        </button>
      </div>
    </form>
  )
}

export default function Tipos({ tipos }: { tipos: Tipo[] }) {
  const router = useRouter()
  const [editando, setEditando] = useState<string | 'novo' | null>(null)
  const [ocupado, comecar] = useTransition()
  const fazer = (acao: () => Promise<unknown>) =>
    comecar(async () => {
      await acao()
      router.refresh()
    })

  return (
    <div className="space-y-2">
      {tipos.map((t, i) =>
        editando === t.id ? (
          <Formulario key={t.id} tipo={t} aoTerminar={() => setEditando(null)} />
        ) : (
          <div key={t.id} className={`flex items-center gap-1 rounded-2xl bg-white py-2 pl-4 pr-1 ring-1 ring-pink-100 ${t.ativo ? '' : 'opacity-50'}`}>
            <span className="flex-1">
              <span className="block text-lg text-gray-900">{t.nome}</span>
              <span className="block text-sm text-gray-500">
                {t.ativo ? (t.retornoDias ? `oferecer de novo em ${t.retornoDias} dias` : 'sem sugestão de retorno') : 'escondido da agenda'}
              </span>
            </span>
            <button aria-label={`Subir ${t.nome}`} disabled={i === 0 || ocupado} onClick={() => fazer(() => moverTipo(t.id, -1))} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50 disabled:opacity-30">
              <ArrowUp className="h-5 w-5" />
            </button>
            <button
              aria-label={`Descer ${t.nome}`}
              disabled={i === tipos.length - 1 || ocupado}
              onClick={() => fazer(() => moverTipo(t.id, 1))}
              className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50 disabled:opacity-30"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              aria-label={t.ativo ? `Esconder ${t.nome} da agenda` : `Mostrar ${t.nome} na agenda`}
              disabled={ocupado}
              onClick={() => fazer(() => alternarTipo(t.id, !t.ativo))}
              className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50"
            >
              {t.ativo ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
            </button>
            <button aria-label={`Editar ${t.nome}`} onClick={() => setEditando(t.id)} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50">
              <Pencil className="h-5 w-5" />
            </button>
          </div>
        )
      )}
      {editando === 'novo' ? (
        <Formulario tipo={null} aoTerminar={() => setEditando(null)} />
      ) : (
        <button
          onClick={() => setEditando('novo')}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white text-lg font-semibold text-pink-800 ring-1 ring-pink-200 active:bg-pink-50"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          Novo tipo de serviço
        </button>
      )}
    </div>
  )
}
