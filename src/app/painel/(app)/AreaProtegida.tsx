'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Fingerprint, Lock } from 'lucide-react'
import { browserSupportsWebAuthn } from '@simplewebauthn/browser'
import { usarDigital } from '../digital'

/** Botão pequeno para mostrar um dado protegido (ex.: valor) confirmando a digital ali mesmo */
export function VerComDigital({ texto = 'Ver com a digital' }: { texto?: string }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  return (
    <button
      type="button"
      disabled={ocupado}
      onClick={async () => {
        setOcupado(true)
        try {
          await usarDigital()
          router.refresh()
        } catch {}
        setOcupado(false)
      }}
      className="flex min-h-11 items-center gap-2 text-base font-semibold text-pink-700 disabled:opacity-60"
    >
      <Fingerprint className="h-5 w-5" aria-hidden="true" />
      {texto}
    </button>
  )
}

/**
 * Tela mostrada antes do financeiro e dos dados das clientes, quando a digital
 * não foi confirmada nos últimos minutos. Quem não tem digital no aparelho
 * confirma entrando de novo pelo Google.
 */
export default function ConfirmarDigital({ area, volta }: { area: string; volta: string }) {
  const router = useRouter()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [suporta, setSuporta] = useState(false)
  useEffect(() => setSuporta(browserSupportsWebAuthn()), [])

  return (
    <section className="flex flex-col items-center pt-10 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-pink-50">
        <Lock className="h-8 w-8 text-pink-700" aria-hidden="true" />
      </span>
      <h1 className="mt-5 font-serif text-3xl font-bold text-gray-900">{area}</h1>
      <p className="mt-3 max-w-xs text-lg text-gray-600">Para proteger esses dados, confirme que é você.</p>

      {erro && (
        <p role="alert" className="mt-4 text-base text-pink-800">
          {erro}
        </p>
      )}

      <button
        disabled={ocupado}
        className="mt-8 flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60"
        onClick={async () => {
          setOcupado(true)
          setErro(null)
          try {
            await usarDigital()
            router.refresh()
          } catch (err) {
            const nome = err instanceof Error ? err.name : ''
            if (nome !== 'NotAllowedError' && !(err as { code?: string })?.code?.includes('ABORTED'))
              setErro(err instanceof Error ? err.message : 'Não deu certo. Tente de novo.')
            setOcupado(false)
          }
        }}
        hidden={!suporta}
      >
        <Fingerprint className="h-6 w-6" aria-hidden="true" />
        Confirmar com a digital
      </button>

      <a
        href={`/api/auth/google?volta=${encodeURIComponent(volta)}`}
        className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl text-base text-gray-600 active:bg-gray-100"
      >
        Confirmar entrando com o Google
      </a>
    </section>
  )
}
