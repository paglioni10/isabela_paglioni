'use client'

import { usePathname } from 'next/navigation'

// Esconde elementos do site (cabeçalho, botões flutuantes, contador) dentro do painel
export default function EsconderNoPainel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/painel')) return null
  return <>{children}</>
}
