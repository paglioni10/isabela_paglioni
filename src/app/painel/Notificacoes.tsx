'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff } from 'lucide-react'

const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
const SW = '/painel-sw.js'
const ESCOPO = '/painel' // sem barra no fim: inclui a própria /painel (tela Hoje)

type Estado = 'conferindo' | 'sem-suporte' | 'iphone-navegador' | 'bloqueado' | 'desligado' | 'ligado'

function base64ParaBytes(base64: string) {
  const b64 = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const bruto = atob(b64)
  const bytes = new Uint8Array(new ArrayBuffer(bruto.length))
  for (let i = 0; i < bruto.length; i++) bytes[i] = bruto.charCodeAt(i)
  return bytes
}

async function chamar(metodo: 'POST' | 'PATCH' | 'DELETE', corpo: unknown) {
  const res = await fetch('/api/painel/push', { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
  const dados = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(dados.erro ?? 'Não deu certo.')
  return dados
}

/**
 * Liga as notificações deste aparelho. "Avisos da equipe" (publicado, erro,
 * pedido de ajuste) é uma escolha de cada aparelho, desligada por padrão.
 */
export default function Notificacoes({ mostrarEquipe }: { mostrarEquipe: boolean }) {
  const [estado, setEstado] = useState<Estado>('conferindo')
  const [ocupado, setOcupado] = useState(false)
  const [equipe, setEquipe] = useState(false)
  const [endpoint, setEndpoint] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!CHAVE_PUBLICA) return setEstado('sem-suporte')
    const suporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (!suporta) {
      // No iPhone, notificação só existe no app aberto pelo ícone da tela inicial
      setEstado(/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iphone-navegador' : 'sem-suporte')
      return
    }
    if (Notification.permission === 'denied') return setEstado('bloqueado')
    navigator.serviceWorker
      .register(SW, { scope: ESCOPO })
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!sub || Notification.permission !== 'granted') return setEstado('desligado')
        const r = await fetch(`/api/painel/push?endpoint=${encodeURIComponent(sub.endpoint)}`).then((x) => x.json())
        if (!r.inscrito) {
          // O aparelho tinha inscrição, mas o servidor esqueceu: registra de novo
          const json = sub.toJSON()
          await chamar('POST', { endpoint: sub.endpoint, keys: json.keys })
        }
        setEndpoint(sub.endpoint)
        setEquipe(Boolean(r.equipe))
        setEstado('ligado')
      })
      .catch(() => setEstado('sem-suporte'))
  }, [])

  async function ligar() {
    setOcupado(true)
    setErro(null)
    try {
      // Pedir a permissão primeiro: o iPhone só aceita se vier direto do toque no botão
      const permissao = await Notification.requestPermission()
      if (permissao !== 'granted') return setEstado(permissao === 'denied' ? 'bloqueado' : 'desligado')
      const reg = await navigator.serviceWorker.register(SW, { scope: ESCOPO })
      await navigator.serviceWorker.ready
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(CHAVE_PUBLICA!) }))
      const r = await chamar('POST', { endpoint: sub.endpoint, keys: sub.toJSON().keys })
      setEndpoint(sub.endpoint)
      setEquipe(Boolean(r.equipe))
      await reg.showNotification('Notificações ativadas', {
        body: 'Você vai receber um aviso quando tiver post para aprovar.',
        icon: '/painel/icon-192.png',
      })
      setEstado('ligado')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para ativar.')
    } finally {
      setOcupado(false)
    }
  }

  async function desligar() {
    setOcupado(true)
    setErro(null)
    try {
      const reg = await navigator.serviceWorker.getRegistration(ESCOPO)
      const sub = await reg?.pushManager.getSubscription()
      if (sub) {
        await chamar('DELETE', { endpoint: sub.endpoint })
        await sub.unsubscribe()
      }
      setEstado('desligado')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não deu para desativar.')
    } finally {
      setOcupado(false)
    }
  }

  async function mudarEquipe(valor: boolean) {
    if (!endpoint) return
    setEquipe(valor)
    try {
      await chamar('PATCH', { endpoint, equipe: valor })
    } catch (err) {
      setEquipe(!valor)
      setErro(err instanceof Error ? err.message : 'Não deu para salvar.')
    }
  }

  if (estado === 'conferindo' || estado === 'sem-suporte') return null

  return (
    <div className="rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
      {estado === 'ligado' ? (
        <>
          <div className="flex items-center gap-3">
            <Bell className="h-6 w-6 text-pink-700" aria-hidden="true" />
            <p className="flex-1 text-lg text-gray-900">Notificações ligadas neste aparelho</p>
          </div>
          <p className="mt-1 text-base text-gray-500">Nada à noite (21h às 8h) nem no domingo: o aviso chega depois.</p>
          {mostrarEquipe && (
            <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={equipe}
                onChange={(e) => mudarEquipe(e.currentTarget.checked)}
                className="mt-1 h-6 w-6 shrink-0 accent-pink-600"
              />
              <span className="text-base text-gray-700">Receber também os avisos da equipe (publicado, erro, pedido de ajuste). Esses chegam a qualquer hora.</span>
            </label>
          )}
          <button
            onClick={desligar}
            disabled={ocupado}
            className="mt-3 flex min-h-12 items-center gap-2 rounded-xl px-2 text-base text-gray-600 active:bg-gray-100 disabled:opacity-60"
          >
            <BellOff className="h-5 w-5" aria-hidden="true" />
            Desligar
          </button>
        </>
      ) : (
        <>
          <p className="text-lg font-semibold text-gray-900">Receba um aviso quando tiver post para aprovar</p>
          {estado === 'iphone-navegador' ? (
            <p className="mt-2 text-base text-gray-600">No iPhone, as notificações só funcionam pelo app: abra o Painel da Isa pelo ícone da tela de início.</p>
          ) : estado === 'bloqueado' ? (
            <p className="mt-2 text-base text-gray-600">
              As notificações estão bloqueadas. Libere nos ajustes do celular, em Notificações, para o Painel da Isa, e abra o app de novo.
            </p>
          ) : (
            <button
              onClick={ligar}
              disabled={ocupado}
              className="mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60"
            >
              <Bell className="h-6 w-6" aria-hidden="true" />
              Ativar notificações
            </button>
          )}
        </>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-base text-pink-800">
          {erro}
        </p>
      )}
    </div>
  )
}
