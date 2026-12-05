import type { Metadata } from 'next'
import Cabecalho from './Cabecalho'
import Transicao from './Transicao'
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
    <div data-painel className="mx-auto flex min-h-dvh w-full max-w-xl flex-col overflow-x-clip px-5 pb-32 text-lg">
      <Cabecalho />
      <main className="mt-2 min-w-0 flex-1">
        <RegistrarApp />
        <FilaGlobal />
        <PendenciasGlobal />
        <Transicao>{children}</Transicao>
      </main>
      <Navegacao />
    </div>
  )
}
