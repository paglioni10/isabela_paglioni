'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, MessageCircle, PartyPopper, Pencil, Undo2 } from 'lucide-react'
import type { ChaveMensagem } from '../../../../db/schema'
import { desfazerContato, registrarContato } from './acoes'

type Pendencia = { chave: ChaveMensagem; referencia: string; clienteId: string; nome: string; telefone: string | null; motivo: string; texto: string }

const linkWhatsApp = (digitos: string, mensagem: string) => `https://wa.me/${digitos}?text=${encodeURIComponent(mensagem)}`
const chaveDe = (p: Pendencia) => `${p.clienteId}|${p.chave}|${p.referencia}`
/** Grupos grandes (Natal para todas) começam fechados para não virar uma tela sem fim */
const ABERTO_ATE = 8

function Cartao({ p, aoTerminar }: { p: Pendencia; aoTerminar: (r: 'enviado' | 'pulado') => void }) {
  const [texto, setTexto] = useState(p.texto)
  const [editando, setEditando] = useState(false)
  return (
    <li className="rounded-2xl bg-white px-4 py-4 ring-1 ring-pink-100">
      <div className="flex items-start gap-3">
        <span className="flex-1">
          <Link href={`/painel/clientes/${p.clienteId}`} className="block text-lg font-semibold text-gray-900">
            {p.nome}
          </Link>
          <span className="block text-base text-gray-500">{p.motivo}</span>
        </span>
        <button type="button" onClick={() => setEditando(!editando)} aria-label="Mudar o texto desta mensagem" aria-pressed={editando} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50">
          <Pencil className="h-5 w-5 text-gray-500" aria-hidden="true" />
        </button>
      </div>
      {editando ? (
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={5} aria-label={`Mensagem para ${p.nome}`} className="mt-2 w-full rounded-2xl border border-pink-200 px-4 py-3 text-base leading-relaxed focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200" />
      ) : (
        <p className="mt-2 whitespace-pre-line rounded-xl bg-gray-50 px-3 py-2 text-base text-gray-700">{texto}</p>
      )}
      <div className="mt-3 flex gap-2">
        {p.telefone ? (
          <a
            href={linkWhatsApp(p.telefone, texto)}
            target="_blank"
            rel="noreferrer"
            onClick={() => aoTerminar('enviado')}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-green-700 px-4 text-base font-semibold text-white active:bg-green-800"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            WhatsApp
          </a>
        ) : (
          <span className="flex min-h-12 flex-1 items-center justify-center rounded-2xl bg-gray-100 px-4 text-base text-gray-500">Sem WhatsApp no cadastro</span>
        )}
        <button type="button" onClick={() => aoTerminar('pulado')} className="min-h-12 rounded-2xl px-4 text-base font-semibold text-gray-600 ring-1 ring-gray-200 active:bg-gray-50">
          Pular
        </button>
      </div>
    </li>
  )
}

export default function Lista({ pendentes, nomes }: { pendentes: Pendencia[]; nomes: Record<ChaveMensagem, string> }) {
  const [feitas, setFeitas] = useState<{ p: Pendencia; resultado: 'enviado' | 'pulado' }[]>([])
  const [abertos, setAbertos] = useState<Record<string, boolean>>({})
  const [erro, setErro] = useState<string | null>(null)
  const sumiram = new Set(feitas.map((f) => chaveDe(f.p)))
  const restantes = pendentes.filter((p) => !sumiram.has(chaveDe(p)))
  const grupos = [...Map.groupBy(restantes, (p) => p.chave)]

  const terminar = (p: Pendencia, resultado: 'enviado' | 'pulado') => {
    setFeitas((f) => [{ p, resultado }, ...f])
    registrarContato(p.clienteId, p.chave, p.referencia, resultado)
      .then((r) => {
        if (!r.ok) throw new Error()
      })
      .catch(() => {
        setErro('Não deu para registrar. Confira a internet.')
        setFeitas((f) => f.filter((x) => chaveDe(x.p) !== chaveDe(p)))
      })
  }
  const desfazer = (p: Pendencia) => {
    setFeitas((f) => f.filter((x) => chaveDe(x.p) !== chaveDe(p)))
    void desfazerContato(p.clienteId, p.chave, p.referencia)
  }

  return (
    <div className="mt-5">
      {erro && (
        <p role="alert" className="mb-3 text-base text-pink-800">
          {erro}
        </p>
      )}
      {feitas.length > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-green-50 px-4 py-3 ring-1 ring-green-200" aria-live="polite">
          <span className="flex-1 text-base text-green-900">
            {feitas[0].resultado === 'enviado' ? 'Marcada como enviada' : 'Pulada'}: {feitas[0].p.nome}
          </span>
          <button type="button" onClick={() => desfazer(feitas[0].p)} className="flex min-h-11 items-center gap-1 text-base font-semibold text-green-900">
            <Undo2 className="h-5 w-5" aria-hidden="true" />
            Desfazer
          </button>
        </div>
      )}
      {restantes.length === 0 ? (
        <div className="rounded-2xl bg-white px-5 py-6 text-center ring-1 ring-pink-100">
          <PartyPopper className="mx-auto h-8 w-8 text-pink-600" aria-hidden="true" />
          <p className="mt-2 text-lg text-gray-700">Nenhuma mensagem para mandar hoje.</p>
        </div>
      ) : (
        grupos.map(([chave, itens]) => {
          const aberto = abertos[chave] ?? itens.length <= ABERTO_ATE
          return (
            <section key={chave} className="mb-6">
              <button type="button" onClick={() => setAbertos((a) => ({ ...a, [chave]: !aberto }))} aria-expanded={aberto} className="flex min-h-12 w-full items-center gap-2 text-left">
                <h2 className="flex-1 font-serif text-2xl font-bold text-gray-900">
                  {nomes[chave]} <span className="text-lg font-normal text-gray-500">({itens.length})</span>
                </h2>
                <ChevronDown className={`h-5 w-5 text-gray-500 transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {aberto && (
                <ul className="mt-2 space-y-3">
                  {itens.map((p) => (
                    <Cartao key={chaveDe(p)} p={p} aoTerminar={(r) => terminar(p, r)} />
                  ))}
                </ul>
              )}
            </section>
          )
        })
      )}
    </div>
  )
}
