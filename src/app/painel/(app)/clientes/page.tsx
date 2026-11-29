import { exigirUsuario } from '../../../../lib/sessao'
import ConfirmarDigital from '../AreaProtegida'
import EmBreve from '../EmBreve'

export const dynamic = 'force-dynamic'

export default async function Clientes() {
  // Dados pessoais das clientes: pede a digital de novo (opção C)
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Clientes" volta="/painel/clientes" />

  return (
    <EmBreve
      titulo="Clientes"
      texto="Aqui vão ficar as suas clientes, com o histórico de serviços, aniversários e de onde cada uma veio."
    />
  )
}
