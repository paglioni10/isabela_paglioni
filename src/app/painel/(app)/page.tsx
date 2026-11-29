import { exigirUsuario } from '../../../lib/sessao'
import { OfertaDigital } from '../digital'
import Link from 'next/link'
import { BarChart3 } from 'lucide-react'

export const dynamic = 'force-dynamic'

const saudacao = () => {
  const hora = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: 'numeric', hourCycle: 'h23' }))
  return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'
}

// Tela "Hoje": por enquanto só a saudação; os blocos chegam com as próximas entregas
export default async function Hoje() {
  const usuario = await exigirUsuario()
  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">
        {saudacao()}, {usuario.nome}
      </h1>
      <p className="mt-3 text-lg text-gray-600">O painel novo está sendo montado. Em breve, o seu dia aparece aqui.</p>
      <OfertaDigital />
      <Link
        href="/painel/metricas"
        className="mt-6 flex min-h-16 items-center gap-4 rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100 active:bg-pink-50"
      >
        <BarChart3 className="h-6 w-6 text-pink-700" aria-hidden="true" />
        <span className="flex-1 text-lg font-semibold text-gray-900">Visitas do site</span>
      </Link>
    </section>
  )
}
