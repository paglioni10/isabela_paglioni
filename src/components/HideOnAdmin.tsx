'use client'

import { usePathname } from 'next/navigation'

// Esconde elementos do site (header, botões flutuantes, contador) dentro dos painéis
export default function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/painel')) return null
  return <>{children}</>
}
