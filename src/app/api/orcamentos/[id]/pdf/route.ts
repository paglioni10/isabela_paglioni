// PDF do orçamento (para baixar ou mandar pelo WhatsApp). Pede a digital confirmada.
import { usuarioAtual } from '../../../../../lib/sessao'
import { buscarOrcamento, lerAjustes, numeroDoOrcamento } from '../../../../../lib/orcamentos'
import { gerarPdf } from '../../../../../lib/orcamento-pdf'
import { SITE_CONTENT } from '../../../../../constants/content'

export const dynamic = 'force-dynamic'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual()
  if (!usuario?.confirmado) return new Response('Confirme com a digital.', { status: 401 })
  const o = await buscarOrcamento(usuario.empresaId, (await params).id)
  if (!o) return new Response('Orçamento não encontrado.', { status: 404 })
  const ajustes = await lerAjustes(usuario.empresaId)

  const numero = numeroDoOrcamento(o)
  const pdf = await gerarPdf({
    numero,
    data: (o.enviadoEm ?? o.criadoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', year: 'numeric' }),
    cliente: o.cliente,
    bairro: o.bairro,
    titulo: o.titulo,
    etapas: o.etapas
      .split('\n')
      .map((e) => e.replace(/^[-•*\s]+/, '').trim())
      .filter(Boolean),
    escopo: o.escopo,
    textoConsignado: o.textoConsignado,
    observacoes: o.observacoes,
    valorCentavos: o.valorCentavos,
    sinalPct: o.sinalPct,
    formasPagamento: o.formasPagamento,
    assinatura: ajustes.assinatura,
    whatsapp: SITE_CONTENT.contact.phoneDisplay,
    instagram: '@' + (SITE_CONTENT.contact.instagram.split('/').filter(Boolean).pop() ?? ''),
  })
  const nomeArquivo = `Orcamento-${numero}-${o.cliente.split(' ')[0]}.pdf`.normalize('NFD').replace(/[̀-ͯ]/g, '')
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${nomeArquivo}"`,
      'Cache-Control': 'no-store',
    },
  })
}
