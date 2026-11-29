'use client'

import { useSyncExternalStore } from 'react'
import { lerEstado, ouvir, type Estado } from './fila'

const vazio: Estado = { itens: [], enviando: null, enviado: 0, total: 0, esperandoInternet: false, concluidos: 0 }

/** Estado da fila de envio, atualizado ao vivo */
export function useFila() {
  return useSyncExternalStore(ouvir, lerEstado, () => vazio)
}
