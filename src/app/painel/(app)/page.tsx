import { exigirUsuario } from '../../../lib/sessao'
import { OfertaDigital } from '../digital'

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
    </section>
  )
}
