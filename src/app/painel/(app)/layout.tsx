import type { Metadata } from 'next'
import { exigirUsuario } from '../../../lib/sessao'

export const metadata: Metadata = { title: 'Painel da Isa', robots: { index: false, follow: false } }

// Tudo dentro de (app) exige login
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario()
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-pink-700">Painel da Isa</p>
        <form action="/api/auth/sair" method="post">
          <button className="min-h-11 rounded-full px-4 text-base text-gray-600 active:bg-pink-100">
            Sair <span className="sr-only">da conta de {usuario.nome}</span>
          </button>
        </form>
      </header>
      <main className="mt-4 flex-1">{children}</main>
    </div>
  )
}
