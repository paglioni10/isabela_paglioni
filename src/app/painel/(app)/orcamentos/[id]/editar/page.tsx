import { notFound } from 'next/navigation'
import { exigirUsuario } from '../../../../../../lib/sessao'
import { buscarOrcamento, dadosDoFormulario, emReais } from '../../../../../../lib/orcamentos'
import ConfirmarDigital from '../../../AreaProtegida'
import FormOrcamento from '../../FormOrcamento'

export const dynamic = 'force-dynamic'

export default async function EditarOrcamento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Editar orçamento" volta={`/painel/orcamentos/${id}/editar`} />
  const o = await buscarOrcamento(usuario.empresaId, id)
  if (!o) notFound()
  const { clientes, modelos, ajustes } = await dadosDoFormulario(usuario.empresaId)
  const calc = (o.calculo ?? {}) as Record<string, unknown>
  const num = (v: unknown, padrao: number) => (typeof v === 'number' ? v : padrao)
  const txt = (v: unknown, padrao: string) => (typeof v === 'string' ? v : padrao)

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Editar orçamento</h1>
      <FormOrcamento
        id={o.id}
        clientes={clientes}
        modelos={modelos}
        ajustes={ajustes}
        inicial={{
          clienteId: o.clienteId,
          novaCliente: null,
          tipoId: o.tipoId ?? '',
          titulo: o.titulo,
          etapas: o.etapas,
          escopo: o.escopo,
          observacoes: o.observacoes ?? '',
          valor: emReais(o.valorCentavos),
          sinalPct: o.sinalPct,
          formasPagamento: o.formasPagamento,
          incluirConsignado: !!o.textoConsignado,
          calculo: o.calculo,
        }}
        calculoInicial={{
          dias: num(calc.dias, 1),
          horasPorDia: num(calc.horasPorDia, 8),
          pessoas: num(calc.pessoas, 2),
          horaBase: txt(calc.horaBase, emReais(ajustes.horaBaseCentavos)),
          diaria: txt(calc.diaria, emReais(ajustes.diariaAssistenteCentavos)),
          deslAssistente: txt(calc.deslAssistente, ''),
          kmIda: txt(calc.kmIda, ''),
          modo: calc.modo === 'uber' ? 'uber' : 'carro',
        }}
      />
    </section>
  )
}
