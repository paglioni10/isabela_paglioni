'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, CircleAlert, Film, Image as ImageIcon, WifiOff, X } from 'lucide-react'
import { adicionar, puxarCompartilhados, removerDaFila } from './fila'
import { usandoDadosMoveis } from './envio'
import { useFila } from './useFila'

const AVISO_DADOS_MB = 50

export default function Enviar() {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const fila = useFila()

  const [recebidos, setRecebidos] = useState<string | null>(null)

  // Cada arquivo que termina de subir aparece na grade de enviados
  useEffect(() => {
    if (fila.concluidos > 0) router.refresh()
  }, [fila.concluidos, router])

  // Veio da galeria (Compartilhar → Painel da Isa): coloca os arquivos na fila
  useEffect(() => {
    const aviso = new URLSearchParams(window.location.search).get('compartilhados')
    puxarCompartilhados()
      .then((n) => {
        if (aviso === 'erro') setRecebidos('Não deu para receber os arquivos da galeria. Abra o app uma vez e compartilhe de novo.')
        else if (n > 0) setRecebidos(`${n} ${n === 1 ? 'arquivo recebido' : 'arquivos recebidos'} da galeria.`)
      })
      .catch(() => {})
    if (aviso) router.replace('/painel/fotos', { scroll: false })
  }, [router])

  function escolher(arquivos: FileList | null) {
    if (!arquivos?.length) return
    const lista = [...arquivos]
    const mbVideo = lista.filter((a) => a.type.startsWith('video/')).reduce((s, a) => s + a.size, 0) / 1024 / 1024
    if (mbVideo > AVISO_DADOS_MB && usandoDadosMoveis()) {
      const seguir = confirm(
        `Você está no 4G/5G e os vídeos somam ${Math.round(mbVideo)} MB. Isso gasta o seu plano de dados. Enviar mesmo assim? (No Wi-Fi não gasta.)`
      )
      if (!seguir) return
    }
    void adicionar(lista)
  }

  return (
    <div>
      <input
        ref={entrada}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime"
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
      <p className="mt-2 text-base text-gray-500">
        Funciona sem internet: os arquivos ficam guardados no celular e sobem sozinhos depois. Também dá para mandar direto da galeria:
        selecione as fotos, toque em Compartilhar e escolha Painel da Isa.
      </p>

      {recebidos && (
        <p role="status" className="mt-4 rounded-2xl bg-white px-4 py-3 text-base text-gray-800 ring-1 ring-pink-200">
          {recebidos}
        </p>
      )}

      {fila.esperandoInternet && fila.itens.some((i) => !i.erro) && (
        <p role="status" className="mt-4 flex items-center gap-2 rounded-2xl bg-gray-900 px-4 py-3 text-base text-white">
          <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
          Esperando a internet voltar para enviar.
        </p>
      )}

      {fila.itens.length > 0 && (
        <ul className="mt-4 space-y-2" aria-live="polite">
          {fila.itens.map((i) => {
            const ativo = fila.enviando === i.id
            const pct = ativo && fila.total ? Math.min(100, Math.round((fila.enviado / fila.total) * 100)) : 0
            const Icone = i.video ? Film : ImageIcon
            return (
              <li key={i.id} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-pink-100">
                <div className="flex items-center gap-3">
                  <Icone className="h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
                  <span className="flex-1 truncate text-base text-gray-800">{i.nome}</span>
                  {i.erro ? (
                    <CircleAlert className="h-5 w-5 text-pink-700" aria-label="Erro" />
                  ) : (
                    <span className="text-sm tabular-nums text-gray-500">{ativo ? `${pct}%` : 'na fila'}</span>
                  )}
                  {(i.erro || !ativo) && (
                    <button
                      aria-label={`Tirar ${i.nome} da fila`}
                      onClick={() => void removerDaFila(i.id)}
                      className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-gray-500 active:bg-pink-50"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  )}
                </div>
                {ativo && (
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
