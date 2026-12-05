import type { Metadata } from 'next'
import Link from 'next/link'
import { Settings } from 'lucide-react'
import { exigirUsuario } from '../../../lib/sessao'
import Navegacao from './Navegacao'
import RegistrarApp from './RegistrarApp'
import FilaGlobal from './fotos/FilaGlobal'
import PendenciasGlobal from './PendenciasGlobal'

export const metadata: Metadata = { title: 'Painel da Isa', robots: { index: false, follow: false } }

// Tudo dentro de (app) exige login.
// Letras e botões grandes de propósito: o painel é usado no celular, no meio do dia.
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  await exigirUsuario()
  return (
    <div data-painel className="mx-auto flex min-h-dvh w-full max-w-xl flex-col overflow-x-clip px-5 pb-32 pt-[calc(env(safe-area-inset-top)+1.25rem)] text-lg">
      <header className="flex items-center justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-pink-700">Painel da Isa</p>
        <Link
          href="/painel/conta"
          aria-label="Conta e aparelhos"
          className="flex h-12 w-12 items-center justify-center rounded-full text-gray-600 active:bg-pink-100"
        >
          <Settings className="h-6 w-6" />
        </Link>
      </header>
      <main className="mt-4 min-w-0 flex-1">
        <RegistrarApp />
        <FilaGlobal />
        <PendenciasGlobal />
        {children}
      </main>
      <Navegacao />
    </div>
  )
}
