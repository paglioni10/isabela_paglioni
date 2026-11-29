import { notFound } from 'next/navigation'
import { exigirUsuario } from '../../../../../../lib/sessao'
import { buscarCliente } from '../../../../../../lib/cliente-busca'
import { formatarTelefone } from '../../../../../../lib/clientes'
import ConfirmarDigital from '../../../AreaProtegida'
import FormCliente from '../../FormCliente'

export const dynamic = 'force-dynamic'

export default async function EditarCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Editar cliente" volta={`/painel/clientes/${id}/editar`} />
  const c = await buscarCliente(usuario.empresaId, id)
  if (!c) notFound()

  const s = (v: number | null) => (v === null ? '' : String(v))
  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Editar cliente</h1>
      <FormCliente
        id={c.id}
        inicial={{
          nome: c.nome,
          telefone: formatarTelefone(c.telefone),
          email: c.email ?? '',
          aniversarioDia: s(c.aniversarioDia),
          aniversarioMes: s(c.aniversarioMes),
          anoNascimento: s(c.anoNascimento),
          ehMae: c.ehMae,
          endereco: c.endereco ?? '',
          bairro: c.bairro ?? '',
          cidade: c.cidade ?? '',
          origem: c.origem ?? '',
          origemDetalhe: c.origemDetalhe ?? '',
          instagram: c.instagram ? `@${c.instagram}` : '',
          autorizaImagem: c.autorizaImagem,
          autorizaMarcacao: c.autorizaMarcacao,
          observacoes: c.observacoes ?? '',
        }}
      />
    </section>
  )
}
