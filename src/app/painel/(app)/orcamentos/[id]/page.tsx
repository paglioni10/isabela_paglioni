import { notFound } from 'next/navigation'
import { exigirUsuario } from '../../../../../lib/sessao'
import { buscarOrcamento, lerAjustes, numeroDoOrcamento } from '../../../../../lib/orcamentos'
import { SITE_CONTENT } from '../../../../../constants/content'
import ConfirmarDigital from '../../AreaProtegida'
import AcoesOrcamento from './Acoes'

export const dynamic = 'force-dynamic'

const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const SITUACAO: Record<string, string> = { rascunho: 'Ainda não enviado', enviado: 'Enviado', virou_servico: 'Fechou ✓', nao_fechou: 'Não fechou' }

// Prévia: o mesmo conteúdo do PDF, do jeito que a cliente vai ver
export default async function Orcamento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Orçamento" volta={`/painel/orcamentos/${id}`} />
  const o = await buscarOrcamento(usuario.empresaId, id)
  if (!o) notFound()
  const ajustes = await lerAjustes(usuario.empresaId)
  const numero = numeroDoOrcamento(o)
  const etapas = o.etapas
    .split('\n')
    .map((e) => e.replace(/^[-•*\s]+/, '').trim())
    .filter(Boolean)
  const sinal = Math.round((o.valorCentavos * o.sinalPct) / 100)

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="font-serif text-3xl font-bold text-gray-900">Orçamento {numero}</h1>
        <span className="rounded-full bg-pink-50 px-3 py-1 text-sm font-semibold text-pink-800">{SITUACAO[o.status]}</span>
      </div>

      <div className="mt-5">
        <AcoesOrcamento id={o.id} numero={numero} status={o.status} servicoId={o.servicoId} cliente={o.cliente} telefone={o.telefone} />
      </div>

      <p className="mb-2 mt-8 text-sm font-semibold uppercase tracking-wide text-gray-500">Prévia</p>
      <article className="rounded-xl bg-white px-6 py-7 shadow-sm ring-1 ring-gray-200">
        <header className="flex items-start justify-between border-b border-pink-100 pb-4">
          <div>
            <p className="font-serif text-2xl font-bold text-pink-600">Isa Paglioni</p>
            <p className="text-[10px] font-semibold tracking-[0.2em] text-pink-700">PERSONAL ORGANIZER</p>
          </div>
          <p className="text-right text-xs text-gray-500">
            Orçamento <strong className="text-gray-900">nº {numero}</strong>
            <br />
            {(o.enviadoEm ?? o.criadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </header>
        <p className="mt-5 text-sm text-gray-500">
          Para <strong className="text-gray-900">{o.cliente}</strong>
          {o.bairro ? `, ${o.bairro}` : ''}
        </p>
        <h2 className="mt-1 font-serif text-xl font-bold text-gray-900">{o.titulo}</h2>
        {etapas.length > 0 && (
          <>
            <p className="mt-5 text-[10px] font-semibold tracking-[0.15em] text-pink-700">ETAPAS DO TRABALHO</p>
            <ul className="mt-2 space-y-1 text-sm text-gray-900">
              {etapas.map((e, i) => (
                <li key={i} className="flex gap-2">
                  <span className="font-semibold text-pink-600">•</span>
                  {e}
                </li>
              ))}
            </ul>
          </>
        )}
        {o.escopo && <p className="mt-4 rounded-md bg-pink-50/70 px-3 py-2 text-sm font-semibold text-gray-900">{o.escopo}</p>}
        {o.textoConsignado && <p className="mt-3 font-serif text-sm italic text-gray-500">{o.textoConsignado}</p>}
        {o.observacoes && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-900">{o.observacoes}</p>}
        <div className="mt-5 rounded-lg border-[1.5px] border-pink-600 px-4 py-3">
          <p className="text-[10px] font-semibold tracking-[0.15em] text-pink-700">VALOR</p>
          <p className="font-serif text-2xl font-bold text-gray-900">{reais(o.valorCentavos)}</p>
          {o.sinalPct > 0 && o.sinalPct < 100 && (
            <p className="mt-1 text-sm text-gray-900">
              {o.sinalPct}% ({reais(sinal)}) para reservar a data e o restante ({reais(o.valorCentavos - sinal)}) no dia do serviço.
            </p>
          )}
          <p className="mt-1 text-sm text-gray-900">Formas de pagamento: {o.formasPagamento}</p>
        </div>
        <p className="mt-5 font-serif italic text-gray-900">{ajustes.assinatura}</p>
        <footer className="mt-6 flex justify-between border-t border-pink-100 pt-2 text-xs text-gray-500">
          <span>WhatsApp {SITE_CONTENT.contact.phoneDisplay}</span>
          <span>Instagram @{SITE_CONTENT.contact.instagram.split('/').filter(Boolean).pop()}</span>
        </footer>
      </article>
    </section>
  )
}
