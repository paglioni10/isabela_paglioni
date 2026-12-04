import { exigirUsuario } from '../../../../../lib/sessao'
import { dadosDoFormulario, emReais } from '../../../../../lib/orcamentos'
import ConfirmarDigital from '../../AreaProtegida'
import FormOrcamento from '../FormOrcamento'

export const dynamic = 'force-dynamic'

export default async function NovoOrcamento({ searchParams }: { searchParams: Promise<{ cliente?: string; tipo?: string }> }) {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Novo orçamento" volta="/painel/orcamentos/novo" />
  const { cliente, tipo } = await searchParams
  const { clientes, modelos, ajustes, padroes } = await dadosDoFormulario(usuario.empresaId)
  const modelo = modelos.find((m) => m.tipoId === tipo)

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Novo orçamento</h1>
      <FormOrcamento
        id={null}
        clientes={clientes}
        modelos={modelos}
        ajustes={ajustes}
        inicial={{
          clienteId: clientes.some((c) => c.id === cliente) ? cliente! : '',
          novaCliente: null,
          tipoId: modelo?.tipoId ?? '',
          titulo: modelo?.titulo ?? '',
          etapas: modelo?.etapas ?? '',
          escopo: modelo?.escopo ?? '',
          observacoes: modelo?.observacoes ?? '',
          valor: '',
          sinalPct: padroes.sinalPct,
          formasPagamento: padroes.formasPagamento,
          incluirConsignado: true,
          calculo: null,
        }}
        calculoInicial={{
          dias: modelo?.dias ?? 1,
          horasPorDia: modelo?.horasPorDia ?? 8,
          pessoas: modelo?.pessoas ?? 2,
          horaBase: emReais(ajustes.horaBaseCentavos),
          diaria: emReais(ajustes.diariaAssistenteCentavos),
          deslAssistente: '',
          kmIda: '',
          modo: 'carro',
        }}
      />
    </section>
  )
}
