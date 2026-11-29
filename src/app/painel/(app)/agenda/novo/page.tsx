import { exigirUsuario } from '../../../../../lib/sessao'
import { opcoesDoFormulario } from '../../../../../lib/agenda'
import { hojeSP } from '../../../../../lib/datas'
import FormServico from '../FormServico'

export const dynamic = 'force-dynamic'

export default async function NovoServico({ searchParams }: { searchParams: Promise<{ cliente?: string; dia?: string }> }) {
  const usuario = await exigirUsuario()
  const { cliente, dia } = await searchParams
  const { clientes, tipos } = await opcoesDoFormulario(usuario.empresaId)
  const daFicha = clientes.find((c) => c.id === cliente)

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Marcar serviço</h1>
      <FormServico
        id={null}
        clientes={clientes}
        tipos={tipos}
        valorOculto={false}
        inicial={{
          clienteId: daFicha?.id ?? '',
          novaCliente: null,
          tipoId: '',
          dia: dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) ? dia : hojeSP(),
          horaInicio: '08:00',
          diaFim: '',
          horaFim: '',
          endereco: daFicha?.endereco ?? '',
          valor: '',
          assistentes: '',
          observacoes: '',
        }}
      />
    </section>
  )
}
