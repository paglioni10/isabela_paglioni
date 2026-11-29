'use client'

import { apagarTelasGuardadas } from '../RegistrarApp'

// Ao sair, apaga também as telas guardadas no celular para uso sem internet
export default function Sair() {
  return (
    <form
      action="/api/auth/sair"
      method="post"
      className="mt-10"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        await apagarTelasGuardadas()
        form.submit()
      }}
    >
      <button className="min-h-14 w-full rounded-2xl bg-white px-6 text-lg font-semibold text-gray-700 ring-1 ring-gray-200 active:bg-gray-50">
        Sair deste aparelho
      </button>
    </form>
  )
}
