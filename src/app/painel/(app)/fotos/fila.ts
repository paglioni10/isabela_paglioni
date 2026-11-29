// Fila de envio de fotos e vídeos, guardada no próprio celular (IndexedDB).
// Escolheu o arquivo, ele entra na fila na hora, com ou sem internet. A fila sobe
// um arquivo por vez e só tira da fila depois que o servidor confirma que chegou.
// Sem sinal, espera; quando a internet volta (ou o app é aberto de novo), continua.

import { enviarFoto, enviarVideo, lerVideo, reduzirFoto, ErroDeRede } from './envio'

export type ItemFila = {
  id: string
  nome: string
  video: boolean
  mime: string
  arquivo: Blob
  largura?: number
  altura?: number
  duracao?: number
  criadoEm: number
  /** Fotos do trabalho: de qual serviço são, e se são do antes ou do depois */
  servicoId?: string
  momento?: 'antes' | 'depois'
  /** Erro que não se resolve tentando de novo (ex.: tipo de arquivo recusado) */
  erro?: string
}

export type Estado = {
  itens: Omit<ItemFila, 'arquivo'>[]
  enviando: string | null
  enviado: number
  total: number
  esperandoInternet: boolean
  concluidos: number
}

const BANCO = 'painel-isa'
const LOJA = 'fila'

/** Banco local do app (versão 2: fila de fotos, recebidos da galeria e ações pendentes) */
export function abrir() {
  return new Promise<IDBDatabase>((ok, falha) => {
    const pedido = indexedDB.open(BANCO, 2)
    pedido.onupgradeneeded = () => {
      const db = pedido.result
      if (!db.objectStoreNames.contains(LOJA)) db.createObjectStore(LOJA, { keyPath: 'id' })
      // Arquivos compartilhados pela galeria, esperando entrar na fila (ver painel-sw.js)
      if (!db.objectStoreNames.contains('compartilhados')) db.createObjectStore('compartilhados', { autoIncrement: true })
      // Ações feitas sem internet (marcar, finalizar...), esperando para ir ao servidor
      if (!db.objectStoreNames.contains('pendencias')) db.createObjectStore('pendencias', { keyPath: 'id' })
    }
    pedido.onsuccess = () => ok(pedido.result)
    pedido.onerror = () => falha(pedido.error)
  })
}

async function noBanco<T>(modo: IDBTransactionMode, fazer: (loja: IDBObjectStore) => IDBRequest<T>) {
  const db = await abrir()
  return new Promise<T>((ok, falha) => {
    const t = db.transaction(LOJA, modo)
    const pedido = fazer(t.objectStore(LOJA))
    t.oncomplete = () => {
      db.close()
      ok(pedido.result)
    }
    t.onerror = () => {
      db.close()
      falha(t.error)
    }
  })
}

const listar = () => noBanco<ItemFila[]>('readonly', (l) => l.getAll() as IDBRequest<ItemFila[]>)
const guardar = (item: ItemFila) => noBanco('readwrite', (l) => l.put(item))
export const removerDaFila = async (id: string) => {
  await noBanco('readwrite', (l) => l.delete(id))
  await atualizarEstado()
}

// ── Estado para as telas ────────────────────────────────────────────

let estado: Estado = { itens: [], enviando: null, enviado: 0, total: 0, esperandoInternet: false, concluidos: 0 }
const ouvintes = new Set<(e: Estado) => void>()
const avisar = (mudanca: Partial<Estado>) => {
  estado = { ...estado, ...mudanca }
  ouvintes.forEach((f) => f(estado))
}
export const lerEstado = () => estado
export function ouvir(f: (e: Estado) => void) {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}
async function atualizarEstado() {
  const itens = (await listar()).sort((a, b) => a.criadoEm - b.criadoEm).map(({ arquivo, ...resto }) => resto)
  avisar({ itens })
}

// ── Entrada na fila ─────────────────────────────────────────────────

export type Destino = { servicoId?: string; momento?: 'antes' | 'depois' }

/** Prepara (reduz as fotos) e coloca na fila. Funciona sem internet. */
export async function adicionar(arquivos: File[], destino: Destino = {}) {
  for (const arquivo of arquivos) {
    const video = arquivo.type.startsWith('video/')
    const base = { id: crypto.randomUUID(), nome: arquivo.name, video, criadoEm: Date.now(), ...destino }
    try {
      if (video) {
        const meta = await lerVideo(arquivo)
        await guardar({ ...base, mime: arquivo.type === 'video/quicktime' ? 'video/quicktime' : 'video/mp4', arquivo, ...meta })
      } else {
        const { blob, largura, altura } = await reduzirFoto(arquivo)
        await guardar({ ...base, mime: 'image/jpeg', arquivo: blob, largura, altura })
      }
    } catch {
      await guardar({ ...base, mime: arquivo.type, arquivo, erro: 'Não deu para abrir este arquivo. Ele é uma foto ou um vídeo?' })
    }
  }
  await atualizarEstado()
  void processar()
}

/** Quantos arquivos chegaram da galeria (Compartilhar → Painel da Isa) e esperam a escolha do serviço */
export async function contarCompartilhados() {
  const db = await abrir()
  const n = await new Promise<number>((ok, falha) => {
    const pedido = db.transaction('compartilhados').objectStore('compartilhados').count()
    pedido.onsuccess = () => ok(pedido.result)
    pedido.onerror = () => falha(pedido.error)
  })
  db.close()
  return n
}

/**
 * Arquivos que vieram da galeria e o service worker guardou: entram na fila
 * (com o serviço escolhido) e saem da área de recebidos.
 */
export async function puxarCompartilhados(destino: Destino = {}) {
  const db = await abrir()
  const arquivos = await new Promise<File[]>((ok, falha) => {
    const t = db.transaction('compartilhados', 'readwrite')
    const loja = t.objectStore('compartilhados')
    const pedido = loja.getAll()
    pedido.onsuccess = () => {
      loja.clear()
    }
    t.oncomplete = () => ok(pedido.result as File[])
    t.onerror = () => falha(t.error)
  })
  db.close()
  if (arquivos.length) await adicionar(arquivos, destino)
  return arquivos.length
}

// ── Envio ───────────────────────────────────────────────────────────

let rodando = false

/** Sobe tudo o que está na fila, um de cada vez. Pode ser chamada à vontade. */
export async function processar() {
  if (rodando) return
  rodando = true
  try {
    await atualizarEstado()
    for (;;) {
      if (!navigator.onLine) return avisar({ esperandoInternet: true, enviando: null })
      const proximo = (await listar()).filter((i) => !i.erro).sort((a, b) => a.criadoEm - b.criadoEm)[0]
      if (!proximo) return avisar({ enviando: null, esperandoInternet: false })

      avisar({ enviando: proximo.id, enviado: 0, total: proximo.arquivo.size, esperandoInternet: false })
      const progresso = (enviado: number, total: number) => avisar({ enviado, total })
      try {
        if (proximo.video) await enviarVideo(proximo, progresso)
        else await enviarFoto(proximo, progresso)
        await noBanco('readwrite', (l) => l.delete(proximo.id))
        avisar({ concluidos: estado.concluidos + 1 })
        await atualizarEstado()
      } catch (err) {
        if (err instanceof ErroDeRede) {
          // Caiu a internet: o arquivo continua na fila e a fila tenta de novo depois
          return avisar({ esperandoInternet: true, enviando: null })
        }
        await guardar({ ...proximo, erro: err instanceof Error ? err.message : 'Não deu certo.' })
        await atualizarEstado()
      }
    }
  } finally {
    rodando = false
  }
}

let iniciada = false
/** Liga a fila: processa ao abrir o app, quando a internet volta e a cada minuto. */
export function iniciarFila() {
  if (iniciada || typeof window === 'undefined' || !('indexedDB' in window)) return
  iniciada = true
  window.addEventListener('online', () => void processar())
  setInterval(() => void processar(), 60_000)
  void processar()
}
