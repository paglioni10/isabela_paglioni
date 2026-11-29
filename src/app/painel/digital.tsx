'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Fingerprint, Trash2 } from 'lucide-react'
import { browserSupportsWebAuthn, startAuthentication, startRegistration, WebAuthnError } from '@simplewebauthn/browser'

const LEMBRETE = 'painel_digital' // 'sim' (cadastrou neste aparelho) ou 'nao' (recusou a oferta)

const lerLembrete = () => {
  try {
    return localStorage.getItem(LEMBRETE)
  } catch {
    return null
  }
}
const gravarLembrete = (valor: string) => {
  try {
    localStorage.setItem(LEMBRETE, valor)
  } catch {}
}

async function postar<T>(url: string, corpo?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  const dados = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(dados.erro ?? 'Algo deu errado. Tente de novo.')
  return dados as T
}

// A pessoa cancelou a janela da digital: não é erro, só não mostra mensagem
const cancelou = (err: unknown) =>
  (err instanceof WebAuthnError && err.code === 'ERROR_CEREMONY_ABORTED') ||
  (err instanceof Error && err.name === 'NotAllowedError')

/** Confirma a digital. Sem sessão, entra no painel; com sessão, libera as áreas protegidas. */
export async function usarDigital() {
  const opcoes = await postar<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/api/passkey/entrar/opcoes')
  const resposta = await startAuthentication({ optionsJSON: opcoes })
  await postar('/api/passkey/entrar', resposta)
  gravarLembrete('sim')
}

async function cadastrarDigital() {
  const opcoes = await postar<Parameters<typeof startRegistration>[0]['optionsJSON']>('/api/passkey/registro/opcoes')
  const resposta = await startRegistration({ optionsJSON: opcoes })
  await postar('/api/passkey/registro', resposta)
  gravarLembrete('sim')
}

const botaoPrincipal =
  'flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60'

/** Tela de entrar: botão da digital (só aparece se o celular suporta) */
export function EntrarComDigital() {
  const router = useRouter()
  const [suporta, setSuporta] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => setSuporta(browserSupportsWebAuthn()), [])
  if (!suporta) return null

  return (
    <div className="mt-8">
      <button
        className={botaoPrincipal}
        disabled={ocupado}
        onClick={async () => {
          setOcupado(true)
          setErro(null)
          try {
            await usarDigital()
            router.replace('/painel')
            router.refresh()
          } catch (err) {
            if (!cancelou(err)) setErro(err instanceof Error ? err.message : 'Não deu certo. Tente de novo.')
            setOcupado(false)
          }
        }}
      >
        <Fingerprint className="h-6 w-6" aria-hidden="true" />
        Entrar com a digital
      </button>
      {erro && (
        <p role="alert" className="mt-3 text-base text-pink-800">
          {erro}
        </p>
      )}
      <p className="mt-6 text-base text-gray-500">Primeira vez neste celular? Entre com o Google:</p>
    </div>
  )
}

/** Depois de entrar pelo Google: oferece usar a digital nas próximas vezes */
export function OfertaDigital() {
  const [mostrar, setMostrar] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pronto, setPronto] = useState(false)
  useEffect(() => setMostrar(browserSupportsWebAuthn() && !lerLembrete()), [])
  if (!mostrar) return null

  if (pronto)
    return (
      <div className="mt-6 rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
        <p className="text-lg font-semibold text-gray-900">Pronto! ✓</p>
        <p className="mt-1 text-base text-gray-600">Da próxima vez, é só usar a digital.</p>
      </div>
    )

  return (
    <div className="mt-6 rounded-2xl bg-white px-5 py-5 ring-1 ring-pink-100">
      <div className="flex items-start gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink-50">
          <Fingerprint className="h-7 w-7 text-pink-700" aria-hidden="true" />
        </span>
        <div>
          <p className="text-lg font-semibold text-gray-900">Entrar com a digital?</p>
          <p className="mt-1 text-base text-gray-600">Nas próximas vezes, você entra só com o dedo, sem precisar do Google.</p>
        </div>
      </div>
      {erro && (
        <p role="alert" className="mt-3 text-base text-pink-800">
          {erro}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2">
        <button
          className={botaoPrincipal}
          disabled={ocupado}
          onClick={async () => {
            setOcupado(true)
            setErro(null)
            try {
              await cadastrarDigital()
              setPronto(true)
            } catch (err) {
              if (!cancelou(err)) setErro(err instanceof Error ? err.message : 'Não deu certo. Tente de novo.')
            }
            setOcupado(false)
          }}
        >
          Usar a digital
        </button>
        <button
          className="min-h-12 rounded-2xl text-base text-gray-600 active:bg-gray-100"
          onClick={() => {
            gravarLembrete('nao')
            setMostrar(false)
          }}
        >
          Agora não
        </button>
      </div>
    </div>
  )
}

type Aparelho = { id: string; aparelho: string; criadoEm: string; ultimoUso: string | null }

const quando = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : 'nunca'

/** Conta: aparelhos com digital cadastrada, com opção de remover e de cadastrar este */
export function AparelhosDigital({ aparelhos }: { aparelhos: Aparelho[] }) {
  const router = useRouter()
  const [suporta, setSuporta] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => setSuporta(browserSupportsWebAuthn()), [])

  return (
    <div>
      {aparelhos.length === 0 ? (
        <p className="text-base text-gray-600">Nenhum aparelho com digital ainda.</p>
      ) : (
        <ul className="divide-y divide-pink-50 rounded-2xl bg-white ring-1 ring-pink-100">
          {aparelhos.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-5 py-3">
              <Fingerprint className="h-6 w-6 shrink-0 text-pink-700" aria-hidden="true" />
              <div className="flex-1">
                <p className="text-lg text-gray-900">{a.aparelho}</p>
                <p className="text-sm text-gray-500">
                  Cadastrado em {quando(a.criadoEm)} · último uso: {quando(a.ultimoUso)}
                </p>
              </div>
              <button
                aria-label={`Remover a digital do aparelho ${a.aparelho}`}
                disabled={ocupado === a.id}
                className="flex h-12 w-12 items-center justify-center rounded-full text-gray-500 active:bg-pink-50 disabled:opacity-50"
                onClick={async () => {
                  if (!confirm(`Remover a digital do aparelho "${a.aparelho}"? Nele, será preciso entrar pelo Google de novo.`)) return
                  setOcupado(a.id)
                  try {
                    await postar('/api/passkey/remover', { id: a.id })
                    router.refresh()
                  } catch (err) {
                    setErro(err instanceof Error ? err.message : 'Não deu certo.')
                  }
                  setOcupado(null)
                }}
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-base text-pink-800">
          {erro}
        </p>
      )}
      {suporta && (
        <button
          className="mt-4 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-white px-6 text-lg font-semibold text-pink-800 ring-1 ring-pink-200 active:bg-pink-50 disabled:opacity-60"
          disabled={ocupado === 'novo'}
          onClick={async () => {
            setOcupado('novo')
            setErro(null)
            try {
              await cadastrarDigital()
              router.refresh()
            } catch (err) {
              if (!cancelou(err)) setErro(err instanceof Error ? err.message : 'Não deu certo.')
            }
            setOcupado(null)
          }}
        >
          <Fingerprint className="h-6 w-6" aria-hidden="true" />
          Cadastrar neste aparelho
        </button>
      )}
    </div>
  )
}
