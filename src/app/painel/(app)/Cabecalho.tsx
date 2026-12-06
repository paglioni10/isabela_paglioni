'use client'

// Cabeçalho fixo no topo. Nas abas principais mostra o nome do painel; nas
// telas de dentro, o botão de voltar para a tela "de cima" (como o Android faz).
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowLeft, Settings } from 'lucide-react'
import { Simbolo } from '../../../components/Marca'

const ABAS = ['/painel', '/painel/agenda', '/painel/clientes', '/painel/instagram']

// Telas cujo "de cima" não é simplesmente tirar o último pedaço do endereço
const PAIS: Record<string, string> = {
  '/painel/gastos/novo': '/painel/financeiro',
  '/painel/tipos': '/painel/conta',
  '/painel/conta': '/painel',
}

export function telaDeCima(caminho: string) {
  if (PAIS[caminho]) return PAIS[caminho]
  const partes = caminho.replace(/\/$/, '').split('/')
  return partes.length > 3 ? partes.slice(0, -1).join('/') : '/painel'
}

export default function Cabecalho() {
  const caminho = usePathname()
  const naAba = ABAS.includes(caminho)
  return (
    <header
      style={{ viewTransitionName: 'cabecalho' }}
      className="sticky top-0 z-20 -mx-5 flex items-center justify-between bg-[#FFF5F7]/90 px-5 pb-2 pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur"
    >
      {naAba ? (
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.14em] text-pink-700">
          <Simbolo className="h-6 w-auto" />
          Painel da Isa
        </p>
      ) : (
        <Link
          href={telaDeCima(caminho)}
          transitionTypes={['voltar']}
          data-tipo="voltar"
          className="-ml-2 flex min-h-12 items-center gap-1 rounded-full pl-2 pr-4 text-base font-semibold text-pink-700 active:bg-pink-100"
        >
          <ArrowLeft className="h-6 w-6" aria-hidden="true" />
          Voltar
        </Link>
      )}
      {caminho !== '/painel/conta' && (
        <Link href="/painel/conta" aria-label="Conta e aparelhos" className="flex h-12 w-12 items-center justify-center rounded-full text-gray-600 active:bg-pink-100">
          <Settings className="h-6 w-6" />
        </Link>
      )}
    </header>
  )
}
