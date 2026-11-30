'use client'

// "Olhinho": esconde os valores em dinheiro de todas as telas, para a Isa poder
// mostrar o celular a uma cliente. A escolha fica lembrada neste celular.

import { useSyncExternalStore } from 'react'
import { Eye, EyeOff } from 'lucide-react'

const CHAVE = 'painel_esconder_valores'
const ouvintes = new Set<() => void>()

function ler() {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}
function gravar(esconder: boolean) {
  try {
    localStorage.setItem(CHAVE, esconder ? '1' : '0')
  } catch {}
  ouvintes.forEach((f) => f())
}
function ouvir(f: () => void) {
  ouvintes.add(f)
  window.addEventListener('storage', f)
  return () => {
    ouvintes.delete(f)
    window.removeEventListener('storage', f)
  }
}

export const useValoresEscondidos = () => useSyncExternalStore(ouvir, ler, () => false)

const formatar = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** Mostra "R$ 1.800,00", ou "R$ •••" quando o olhinho está fechado */
export function Valor({ centavos }: { centavos: number }) {
  const escondido = useValoresEscondidos()
  return escondido ? <span aria-label="Valor escondido">R$ •••</span> : <>{formatar(centavos)}</>
}

export function BotaoOlhinho() {
  const escondido = useValoresEscondidos()
  return (
    <button
      onClick={() => gravar(!escondido)}
      aria-pressed={escondido}
      aria-label={escondido ? 'Mostrar valores' : 'Esconder valores'}
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-gray-600 ring-1 ring-pink-100 active:bg-pink-50"
    >
      {escondido ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
    </button>
  )
}
