import { exigirUsuario } from '../../../../../lib/sessao'
import { emReais, lerAjustes, listarModelos } from '../../../../../lib/orcamentos'
import ConfirmarDigital from '../../AreaProtegida'
import { FormAjustes, FormModelo } from './Ajustes'

export const dynamic = 'force-dynamic'

export default async function AjustesOrcamento() {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Ajustes do orçamento" volta="/painel/orcamentos/ajustes" />
  const [a, modelos] = await Promise.all([lerAjustes(usuario.empresaId), listarModelos(usuario.empresaId)])
  const cep = a.cepSaida ? `${a.cepSaida.slice(0, 5)}-${a.cepSaida.slice(5)}` : ''

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Ajustes do orçamento</h1>
      <div className="mt-5">
        <FormAjustes
          inicial={{
            horaBase: emReais(a.horaBaseCentavos),
            diaria: emReais(a.diariaAssistenteCentavos),
            kmCarro: (a.kmCarroCentavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
            kmUber: (a.kmUberCentavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
            cepSaida: cep,
            sinalPct: a.sinalPct,
            formasPagamento: a.formasPagamento,
            textoConsignado: a.textoConsignado ?? '',
            assinatura: a.assinatura,
          }}
        />
      </div>

      <h2 className="mt-10 font-serif text-2xl font-bold text-gray-900">Modelos por serviço</h2>
      <p className="mt-1 text-base text-gray-600">O texto que já vem pronto em cada orçamento. Você pode mudar em cada um antes de enviar.</p>
      <div className="mt-3 space-y-2">
        {modelos.map((m) => (
          <FormModelo
            key={m.id}
            id={m.id}
            tipo={m.tipo}
            inicial={{
              titulo: m.titulo,
              etapas: m.etapas,
              escopo: m.escopo,
              observacoes: m.observacoes ?? '',
              dias: m.dias,
              horasPorDia: m.horasPorDia,
              pessoas: m.pessoas,
            }}
          />
        ))}
      </div>
    </section>
  )
}
