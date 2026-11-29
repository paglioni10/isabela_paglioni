'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Check, CircleAlert, Film, Image as ImageIcon } from 'lucide-react'
import { enviarFoto, enviarVideo, usandoDadosMoveis } from './envio'

type Item = { chave: string; nome: string; video: boolean; enviado: number; total: number; estado: 'enviando' | 'pronto' | 'erro'; erro?: string }

const AVISO_DADOS_MB = 50

export default function Enviar() {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [itens, setItens] = useState<Item[]>([])

  const atualizar = (chave: string, mudanca: Partial<Item>) =>
    setItens((lista) => lista.map((i) => (i.chave === chave ? { ...i, ...mudanca } : i)))

  async function escolher(arquivos: FileList | null) {
    if (!arquivos?.length) return
    const lista = [...arquivos]
    const grandes = lista.filter((a) => a.type.startsWith('video/')).reduce((s, a) => s + a.size, 0) / 1024 / 1024
    if (grandes > AVISO_DADOS_MB && usandoDadosMoveis()) {
      const seguir = confirm(
        `Você está no 4G/5G e os vídeos somam ${Math.round(grandes)} MB. Isso gasta o seu plano de dados. Enviar mesmo assim? (No Wi-Fi não gasta.)`
      )
      if (!seguir) return
    }

    const novos: Item[] = lista.map((a) => ({
      chave: `${a.name}-${a.size}-${a.lastModified}-${Math.random()}`,
      nome: a.name,
      video: a.type.startsWith('video/'),
      enviado: 0,
      total: a.size,
      estado: 'enviando',
    }))
    setItens((atual) => [...novos, ...atual])

    // Um de cada vez: no sinal fraco, dividir a internet entre vários atrasa todos
    for (const [i, arquivo] of lista.entries()) {
      const { chave, video } = novos[i]
      try {
        const enviar = video ? enviarVideo : enviarFoto
        await enviar(arquivo, (enviado, total) => atualizar(chave, { enviado, total }))
        atualizar(chave, { estado: 'pronto' })
        router.refresh()
      } catch (err) {
        atualizar(chave, { estado: 'erro', erro: err instanceof Error ? err.message : 'Não deu certo.' })
      }
    }
  }

  return (
    <div>
      <input
        ref={entrada}
        type="file"
        accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
        multiple
        hidden
        onChange={(e) => {
          escolher(e.target.files)
          e.target.value = ''
        }}
      />
      <button
        onClick={() => entrada.current?.click()}
        className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700"
      >
        <Camera className="h-6 w-6" aria-hidden="true" />
        Escolher fotos e vídeos
      </button>

      {itens.length > 0 && (
        <ul className="mt-5 space-y-2" aria-live="polite">
          {itens.map((i) => {
            const pct = i.total ? Math.min(100, Math.round((i.enviado / i.total) * 100)) : 0
            const Icone = i.video ? Film : ImageIcon
            return (
              <li key={i.chave} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-pink-100">
                <div className="flex items-center gap-3">
                  <Icone className="h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
                  <span className="flex-1 truncate text-base text-gray-800">{i.nome}</span>
                  {i.estado === 'pronto' && <Check className="h-5 w-5 text-green-700" aria-label="Enviado" />}
                  {i.estado === 'erro' && <CircleAlert className="h-5 w-5 text-pink-700" aria-label="Erro" />}
                  {i.estado === 'enviando' && <span className="text-sm tabular-nums text-gray-500">{pct}%</span>}
                </div>
                {i.estado === 'enviando' && (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-pink-50">
                    <div className="h-full rounded-full bg-pink-500 transition-[width]" style={{ width: `${pct}%` }} />
                  </div>
                )}
                {i.erro && <p className="mt-1 text-sm text-pink-800">{i.erro}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
