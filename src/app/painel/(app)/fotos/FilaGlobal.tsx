'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CloudUpload } from 'lucide-react'
import { iniciarFila } from './fila'
import { useFila } from './useFila'

// Liga a fila de envio em qualquer tela do painel e mostra quantos arquivos faltam
export default function FilaGlobal() {
  const pathname = usePathname()
  const fila = useFila()
  useEffect(() => iniciarFila(), [])

  const pendentes = fila.itens.filter((i) => !i.erro).length
  if (pendentes === 0 || pathname.startsWith('/painel/fotos')) return null
  return (
    <Link
      href="/painel/fotos"
      role="status"
      className="mb-3 flex min-h-12 items-center gap-2 rounded-2xl bg-pink-50 px-4 py-2 text-base text-pink-900 ring-1 ring-pink-200"
    >
      <CloudUpload className="h-5 w-5 shrink-0" aria-hidden="true" />
      {fila.esperandoInternet
        ? `${pendentes} ${pendentes === 1 ? 'arquivo esperando' : 'arquivos esperando'} a internet`
        : `Enviando ${pendentes} ${pendentes === 1 ? 'arquivo' : 'arquivos'}…`}
    </Link>
  )
}
