'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { CalendarDays, Camera, FileText, Home, Instagram, Mic, Plus, Receipt, UserPlus, Users, X, CalendarPlus } from 'lucide-react'
import { addTransitionType, startTransition, useEffect, useRef, useState } from 'react'
import Voz from './voz/Voz'

const ABAS = [
  { href: '/painel', rotulo: 'Hoje', Icone: Home },
  { href: '/painel/agenda', rotulo: 'Agenda', Icone: CalendarDays },
  null, // lugar do botão "+"
  { href: '/painel/clientes', rotulo: 'Clientes', Icone: Users },
  { href: '/painel/instagram', rotulo: 'Instagram', Icone: Instagram },
] as const

// Ações do botão "+". As que ainda não existem aparecem com "em breve".
const ACOES = [
  { rotulo: 'Falar', detalhe: 'Diga o que precisa: marcar, remarcar, perguntar da agenda', Icone: Mic, href: 'voz' },
  { rotulo: 'Novo serviço', detalhe: 'Marcar na agenda', Icone: CalendarPlus, href: '/painel/agenda/novo' },
  { rotulo: 'Novo gasto', detalhe: 'Estacionamento, etiquetas, assistente…', Icone: Receipt, href: '/painel/gastos/novo' },
  { rotulo: 'Novo orçamento', detalhe: 'Monta o PDF a partir do modelo do serviço', Icone: FileText, href: '/painel/orcamentos/novo' },
  { rotulo: 'Nova cliente', detalhe: 'Cadastrar alguém', Icone: UserPlus, href: '/painel/clientes/nova' },
  { rotulo: 'Enviar fotos', detalhe: 'Fotos e vídeos de um serviço', Icone: Camera, href: '/painel/fotos' },
] as const

/** Verdadeiro enquanto um campo de texto está em foco (teclado aberto) */
function useDigitando() {
  const [digitando, setDigitando] = useState(false)
  useEffect(() => {
    const ehCampo = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      (el.isContentEditable ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'file', 'range', 'color'].includes(el.type)))
    const entrou = (e: FocusEvent) => ehCampo(e.target) && setDigitando(true)
    // Espera um instante: ao pular de um campo para outro, a barra não pisca
    const saiu = () => setTimeout(() => setDigitando(ehCampo(document.activeElement)), 50)
    document.addEventListener('focusin', entrou)
    document.addEventListener('focusout', saiu)
    return () => {
      document.removeEventListener('focusin', entrou)
      document.removeEventListener('focusout', saiu)
    }
  }, [])
  return digitando
}

export default function Navegacao() {
  const pathname = usePathname()
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [voz, setVoz] = useState(false)
  const digitando = useDigitando()
  const irDepois = useRef<string | null>(null)

  // O menu ganha uma entrada no histórico: o voltar do Android fecha o menu em vez de sair da tela
  const abrir = () => {
    window.history.pushState({ ...window.history.state, painelFolha: true }, '')
    setAberto(true)
  }
  const fechar = () => {
    if (window.history.state?.painelFolha) window.history.back() // o popstate abaixo fecha
    else {
      setAberto(false)
      setVoz(false)
    }
  }
  useEffect(() => {
    const aoVoltar = () => {
      setAberto(false)
      setVoz(false)
      const destino = irDepois.current
      irDepois.current = null
      // Espera o Next terminar de tratar o "voltar" (senão ele passa por cima da ida)
      if (destino)
        setTimeout(
          () =>
            startTransition(() => {
              addTransitionType('avancar')
              router.push(destino)
            }),
          60
        )
    }
    window.addEventListener('popstate', aoVoltar)
    return () => window.removeEventListener('popstate', aoVoltar)
  }, [router])
  // Link tocado dentro do menu: primeiro tira a entrada do menu do histórico, depois vai
  const aoTocarNoMenu = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest('a')
    if (!a || a.target || !a.href.startsWith(location.origin)) return
    e.preventDefault()
    e.stopPropagation()
    const url = new URL(a.href)
    if (window.history.state?.painelFolha) {
      irDepois.current = url.pathname + url.search
      window.history.back()
    } else {
      setAberto(false)
      router.push(url.pathname + url.search)
    }
  }

  // Fecha o menu ao trocar de tela e com a tecla Esc
  useEffect(() => {
    setAberto(false)
    setVoz(false)
  }, [pathname])
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [aberto])

  const ativa = (href: string) => (href === '/painel' ? pathname === '/painel' : pathname.startsWith(href))

  return (
    <>
      {aberto && (
        <div className="fixed inset-0 z-40 flex items-end bg-gray-900/40" onClick={fechar}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={voz ? 'Falar' : 'O que você quer fazer?'}
            className="mx-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-5"
            onClick={(e) => e.stopPropagation()}
            onClickCapture={aoTocarNoMenu}
            data-folha
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-bold text-gray-900">{voz ? 'O que você precisa?' : 'O que você quer fazer?'}</h2>
              <button onClick={fechar} className="flex h-12 w-12 items-center justify-center rounded-full active:bg-gray-100" aria-label="Fechar">
                <X className="h-6 w-6 text-gray-600" />
              </button>
            </div>
            {voz ? (
              <div className="mt-3">
                <Voz aoFechar={fechar} />
              </div>
            ) : (
            <ul className="mt-3 divide-y divide-gray-100">
              {ACOES.map(({ rotulo, detalhe, Icone, href }) => {
                const conteudo = (
                  <>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink-50">
                      <Icone className="h-6 w-6 text-pink-700" aria-hidden="true" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-lg font-semibold text-gray-900">{rotulo}</span>
                      <span className="block text-base text-gray-500">{detalhe}</span>
                    </span>
                    {!href && <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-500">em breve</span>}
                  </>
                )
                return (
                  <li key={rotulo}>
                    {href === 'voz' ? (
                      <button onClick={() => setVoz(true)} className="flex min-h-16 w-full items-center gap-4 py-3 text-left active:bg-pink-50">
                        {conteudo}
                      </button>
                    ) : href ? (
                      <Link href={href} className="flex min-h-16 items-center gap-4 py-3 active:bg-pink-50">
                        {conteudo}
                      </Link>
                    ) : (
                      <div className="flex min-h-16 items-center gap-4 py-3 opacity-60" aria-disabled="true">
                        {conteudo}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            )}
          </div>
        </div>
      )}

      <nav
        style={{ viewTransitionName: 'barra' }}
        aria-label="Seções do painel"
        // Some enquanto ela digita: com o teclado aberto, a barra ficaria por cima dos campos
        hidden={digitando}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-pink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      >
        <ul className="mx-auto grid max-w-xl grid-cols-5 items-end">
          {ABAS.map((aba) =>
            aba === null ? (
              <li key="mais" className="flex justify-center">
                <button
                  onClick={abrir}
                  aria-label="Adicionar"
                  aria-haspopup="dialog"
                  className="mb-3 flex h-16 w-16 -translate-y-3 items-center justify-center rounded-full bg-pink-600 text-white shadow-lg shadow-pink-600/30 active:bg-pink-700"
                >
                  <Plus className="h-8 w-8" strokeWidth={2.5} />
                </button>
              </li>
            ) : (
              <li key={aba.href}>
                <Link
                  href={aba.href}
                  transitionTypes={['aba']}
                  data-tipo="aba"
                  aria-current={ativa(aba.href) ? 'page' : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 text-sm font-medium ${
                    ativa(aba.href) ? 'text-pink-700' : 'text-gray-500'
                  }`}
                >
                  <aba.Icone className="h-6 w-6" aria-hidden="true" strokeWidth={ativa(aba.href) ? 2.5 : 2} />
                  {aba.rotulo}
                </Link>
              </li>
            )
          )}
        </ul>
      </nav>
    </>
  )
}
