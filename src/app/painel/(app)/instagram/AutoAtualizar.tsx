'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Atualiza a tela sozinha (a cada 30 s e ao voltar para o app), para um post novo aparecer sem recarregar
export default function AutoAtualizar() {
  const router = useRouter()
  useEffect(() => {
    const atualizar = () => document.visibilityState === 'visible' && !document.querySelector('textarea:focus') && router.refresh()
    const intervalo = setInterval(atualizar, 30_000)
    document.addEventListener('visibilitychange', atualizar)
    return () => {
      clearInterval(intervalo)
      document.removeEventListener('visibilitychange', atualizar)
    }
  }, [router])
  return null
}
