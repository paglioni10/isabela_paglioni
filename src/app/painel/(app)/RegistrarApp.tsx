'use client'

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'

// Registra o service worker do painel (abrir sem internet, notificações) e
// avisa no topo quando o celular está sem internet.
export default function RegistrarApp() {
  const [semInternet, setSemInternet] = useState(false)

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/painel-sw.js', { scope: '/painel' })
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          // Uma vez por abertura do app, com internet: guarda as telas principais para usar sem sinal
          let jaFeito = false
          try {
            jaFeito = sessionStorage.getItem('painel_aquecido') === '1'
            sessionStorage.setItem('painel_aquecido', '1')
          } catch {}
          if (!jaFeito && navigator.onLine)
            reg.active?.postMessage({ tipo: 'aquecer', urls: ['/painel', '/painel/agenda', '/painel/agenda/novo', '/painel/gastos/novo', '/painel/fotos', '/painel/instagram'] })
        })
        .catch(() => {})
    }
    const atualizar = () => setSemInternet(!navigator.onLine)
    atualizar()
    window.addEventListener('online', atualizar)
    window.addEventListener('offline', atualizar)
    return () => {
      window.removeEventListener('online', atualizar)
      window.removeEventListener('offline', atualizar)
    }
  }, [])

  if (!semInternet) return null
  return (
    <p role="status" className="mb-3 flex items-center gap-2 rounded-2xl bg-gray-900 px-4 py-3 text-base text-white">
      <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
      Sem internet. Você está vendo a última versão guardada.
    </p>
  )
}

/** Apaga as telas guardadas no celular (ao sair da conta) */
export async function apagarTelasGuardadas() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration('/painel')
    reg?.active?.postMessage('apagar-telas')
    await caches.delete('painel-telas')
  } catch {}
}
