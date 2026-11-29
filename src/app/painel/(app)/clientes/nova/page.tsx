import { exigirUsuario } from '../../../../../lib/sessao'
import ConfirmarDigital from '../../AreaProtegida'
import FormCliente, { CLIENTE_VAZIA } from '../FormCliente'

export const dynamic = 'force-dynamic'

export default async function NovaCliente() {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Nova cliente" volta="/painel/clientes/nova" />
  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Nova cliente</h1>
      <FormCliente id={null} inicial={CLIENTE_VAZIA} />
    </section>
  )
}
