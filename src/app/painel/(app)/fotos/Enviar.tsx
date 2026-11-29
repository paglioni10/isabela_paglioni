'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, CircleAlert, Film, Image as ImageIcon, Images, WifiOff, X } from 'lucide-react'
import { adicionar, contarCompartilhados, puxarCompartilhados, removerDaFila, type Destino } from './fila'
import { usandoDadosMoveis } from './envio'
import { useFila } from './useFila'

const AVISO_DADOS_MB = 50

export type ServicoOpcao = { id: string; rotulo: string }

const campo =
  'mt-2 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'

/** De qual serviço são as fotos, e se são do antes ou do depois */
function EscolherDestino({
  servicos,
  destino,
  mudar,
}: {
  servicos: ServicoOpcao[]
  destino: Destino
  mudar: (d: Destino) => void
}) {
  const grupo = useId()
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="text-lg font-semibold text-gray-900">De qual serviço?</span>
        <select value={destino.servicoId ?? ''} onChange={(e) => mudar({ ...destino, servicoId: e.target.value || undefined })} className={campo}>
          <option value="">Nenhum (fotos soltas)</option>
          {servicos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.rotulo}
            </option>
          ))}
        </select>
      </label>
      {destino.servicoId && (
        <fieldset>
          <legend className="text-lg font-semibold text-gray-900">São do</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([undefined, 'antes', 'depois'] as const).map((m) => (
              <label
                key={m ?? 'nada'}
                className={`flex min-h-12 cursor-pointer items-center justify-center rounded-2xl text-base font-semibold ring-1 ${
                  destino.momento === m ? 'bg-pink-600 text-white ring-pink-600' : 'bg-white text-gray-700 ring-pink-100'
                }`}
              >
                <input type="radio" name={`momento-${grupo}`} className="sr-only" checked={destino.momento === m} onChange={() => mudar({ ...destino, momento: m })} />
                {m === 'antes' ? 'Antes' : m === 'depois' ? 'Depois' : 'Tanto faz'}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  )
}

export default function Enviar({ servicos, servicoInicial }: { servicos: ServicoOpcao[]; servicoInicial?: string }) {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const fila = useFila()
  const [destino, setDestino] = useState<Destino>({ servicoId: servicoInicial })
  const [daGaleria, setDaGaleria] = useState(0)
  const [destinoGaleria, setDestinoGaleria] = useState<Destino>({})
  const [aviso, setAviso] = useState<string | null>(null)

  // Cada arquivo que termina de subir aparece na grade de enviados
  useEffect(() => {
    if (fila.concluidos > 0) router.refresh()
  }, [fila.concluidos, router])

  // Veio da galeria (Compartilhar → Painel da Isa): pergunta de qual serviço antes de enviar
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('compartilhados')
    if (param === 'erro') setAviso('Não deu para receber os arquivos da galeria. Abra o app uma vez e compartilhe de novo.')
    contarCompartilhados()
      .then(setDaGaleria)
      .catch(() => {})
    if (param) router.replace('/painel/fotos', { scroll: false })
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
    void adicionar(lista, destino)
  }

  return (
    <div>
      {daGaleria > 0 && (
        <div className="mb-6 rounded-2xl bg-white p-5 ring-2 ring-pink-300">
          <p className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Images className="h-6 w-6 text-pink-700" aria-hidden="true" />
            {daGaleria} {daGaleria === 1 ? 'arquivo chegou' : 'arquivos chegaram'} da galeria
          </p>
          <div className="mt-3">
            <EscolherDestino servicos={servicos} destino={destinoGaleria} mudar={setDestinoGaleria} />
          </div>
          <button
            onClick={async () => {
              const n = await puxarCompartilhados(destinoGaleria)
              setDaGaleria(0)
              setAviso(`${n} ${n === 1 ? 'arquivo entrou' : 'arquivos entraram'} na fila de envio.`)
            }}
            className="mt-4 min-h-14 w-full rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700"
          >
            Enviar {daGaleria === 1 ? 'o arquivo' : `os ${daGaleria}`}
          </button>
        </div>
      )}

      <EscolherDestino servicos={servicos} destino={destino} mudar={setDestino} />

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
        className="mt-5 flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700"
      >
        <Camera className="h-6 w-6" aria-hidden="true" />
        Escolher fotos e vídeos
      </button>
      <p className="mt-2 text-base text-gray-500">
        Funciona sem internet: os arquivos ficam guardados no celular e sobem sozinhos depois. Também dá para mandar direto da galeria:
        selecione as fotos, toque em Compartilhar e escolha Painel da Isa.
      </p>

      {aviso && (
        <p role="status" className="mt-4 rounded-2xl bg-white px-4 py-3 text-base text-gray-800 ring-1 ring-pink-200">
          {aviso}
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
