'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, CloudOff, X } from 'lucide-react'
import { enviarPendencias, listarPendencias, ouvirPendencias, removerPendencia, type Pendencia } from './pendencias'

// Mostra as ações guardadas sem internet e envia sozinha quando a internet volta
export default function PendenciasGlobal() {
  const router = useRouter()
  const [lista, setLista] = useState<Pendencia[]>([])
  const [aberto, setAberto] = useState(false)

  useEffect(() => {
    if (!('indexedDB' in window)) return
    const ler = () => listarPendencias().then(setLista).catch(() => {})
    const enviar = async () => {
      const n = await enviarPendencias().catch(() => 0)
      if (n > 0) router.refresh()
      ler()
    }
    const parar = ouvirPendencias(ler)
    enviar()
    window.addEventListener('online', enviar)
    const intervalo = setInterval(enviar, 60_000)
    return () => {
      parar()
      window.removeEventListener('online', enviar)
      clearInterval(intervalo)
    }
  }, [router])

  if (lista.length === 0) return null
  const comErro = lista.filter((p) => p.erro).length
  return (
    <div className="mb-3 rounded-2xl bg-amber-50 ring-1 ring-amber-200">
      <button onClick={() => setAberto(!aberto)} aria-expanded={aberto} className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left text-base text-amber-900">
        <CloudOff className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="flex-1">
          {lista.length} {lista.length === 1 ? 'ação guardada' : 'ações guardadas'} no celular
          {comErro ? `, ${comErro} com problema` : ', vão quando a internet voltar'}
        </span>
        <ChevronDown className={`h-5 w-5 transition-transform ${aberto ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {aberto && (
        <ul className="border-t border-amber-200 px-4 py-2">
          {lista.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1">
              <span className="flex-1 text-base text-gray-800">
                {p.resumo}
                {p.erro && <span className="block text-sm text-pink-800">{p.erro}</span>}
              </span>
              {p.erro && (
                <button
                  aria-label={`Descartar: ${p.resumo}`}
                  onClick={() => confirm('Descartar esta ação? Ela não vai ser enviada.') && removerPendencia(p.id)}
                  className="flex h-11 w-11 items-center justify-center rounded-full active:bg-amber-100"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
