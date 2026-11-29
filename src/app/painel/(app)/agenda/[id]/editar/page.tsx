import { notFound } from 'next/navigation'
import { exigirUsuario } from '../../../../../../lib/sessao'
import { buscarServico, opcoesDoFormulario } from '../../../../../../lib/agenda'
import { partesSP } from '../../../../../../lib/datas'
import FormServico from '../../FormServico'

export const dynamic = 'force-dynamic'

export default async function EditarServico({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario()
  const s = await buscarServico(usuario.empresaId, (await params).id)
  if (!s) notFound()
  const { clientes, tipos } = await opcoesDoFormulario(usuario.empresaId)
  const inicio = partesSP(s.inicio)
  const fim = s.fim ? partesSP(s.fim) : null
  // Valor em dinheiro só aparece com a digital confirmada há pouco
  const valorOculto = s.valorCentavos !== null && !usuario.confirmado

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Editar serviço</h1>
      <FormServico
        id={s.id}
        clientes={clientes}
        tipos={tipos}
        valorOculto={valorOculto}
        inicial={{
          clienteId: s.clienteId,
          novaCliente: null,
          tipoId: s.tipoId ?? '',
          dia: inicio.dia,
          horaInicio: inicio.hora,
          diaFim: fim && fim.dia !== inicio.dia ? fim.dia : '',
          horaFim: fim?.hora ?? '',
          endereco: s.endereco ?? '',
          valor: s.valorCentavos !== null && !valorOculto ? (s.valorCentavos / 100).toLocaleString('pt-BR') : '',
          assistentes: s.assistentes ?? '',
          observacoes: s.observacoes ?? '',
        }}
      />
    </section>
  )
}
