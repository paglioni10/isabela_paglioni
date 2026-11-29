import { WifiOff } from 'lucide-react'

// Mostrada quando o celular está sem internet e a tela pedida nunca foi aberta antes.
// Estática e sem login, para o app poder guardá-la no celular.
export const dynamic = 'force-static'

export default function SemInternet() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <WifiOff className="h-12 w-12 text-pink-700" aria-hidden="true" />
      <h1 className="mt-5 font-serif text-3xl font-bold text-gray-900">Sem internet</h1>
      <p className="mt-3 max-w-xs text-lg text-gray-600">
        Esta tela ainda não foi aberta neste celular. As fotos que você enviar ficam guardadas e sobem sozinhas quando o sinal voltar.
      </p>
      <a href="/painel" className="mt-8 flex min-h-14 items-center rounded-2xl bg-pink-600 px-8 text-lg font-semibold text-white">
        Tentar de novo
      </a>
    </div>
  )
}
