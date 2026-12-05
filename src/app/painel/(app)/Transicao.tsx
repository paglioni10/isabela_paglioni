'use client'

// Transição entre telas: a tela nova entra pela direita ao tocar num link
// (avançar), pela esquerda no botão Voltar, e só aparece suave ao trocar de aba
// ou no voltar do próprio Android (que não diz para onde vai).
import { addTransitionType, startTransition, useEffect, ViewTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'

const TIPOS = { voltar: 'tela-voltar', aba: 'tela-aba', avancar: 'tela-avancar', default: 'tela-aba' }

export default function Transicao({ children }: { children: React.ReactNode }) {
  const caminho = usePathname()
  const router = useRouter()

  // Todo link do painel vira "avançar", menos os que já dizem o tipo (abas e Voltar)
  useEffect(() => {
    const aoTocar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || a.target || a.hasAttribute('download') || a.dataset.tipo || a.closest('[data-folha]')) return
      const destino = new URL(a.href, location.href)
      if (destino.origin !== location.origin || !destino.pathname.startsWith('/painel') || destino.pathname.startsWith('/painel/entrar')) return
      if (destino.pathname === location.pathname && destino.search === location.search) return
      e.preventDefault()
      startTransition(() => {
        addTransitionType('avancar')
        router.push(destino.pathname + destino.search + destino.hash)
      })
    }
    document.addEventListener('click', aoTocar, true)
    return () => document.removeEventListener('click', aoTocar, true)
  }, [router])

  return (
    <ViewTransition key={caminho} enter={TIPOS} exit={TIPOS} default="none">
      <div>{children}</div>
    </ViewTransition>
  )
}
