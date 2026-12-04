import Link from 'next/link'
import { Settings2 } from 'lucide-react'
import { exigirUsuario } from '../../../../lib/sessao'
import { lerModelosMensagem, mensagensParaHoje, NOMES_MENSAGEM } from '../../../../lib/relacionamento'
import Lista from './Lista'

export const dynamic = 'force-dynamic'

export default async function Mensagens() {
  const usuario = await exigirUsuario()
  const [pendentes, { linkAvaliacao }] = await Promise.all([mensagensParaHoje(usuario.empresaId), lerModelosMensagem(usuario.empresaId)])
  const faltaLink = !linkAvaliacao && pendentes.some((p) => p.chave === 'pos_avaliacao')

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Mensagens</h1>
      <p className="mt-1 text-lg text-gray-600">O texto já vem pronto. Toque em WhatsApp, confira e envie.</p>
      <Link href="/painel/mensagens/modelos" className="mt-3 flex min-h-11 items-center gap-2 text-base font-semibold text-pink-700">
        <Settings2 className="h-5 w-5" aria-hidden="true" />
        Mudar os textos
      </Link>
      {faltaLink && (
        <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-base text-amber-900 ring-1 ring-amber-200">
          Falta o link de avaliação do Google. Coloque em <Link href="/painel/mensagens/modelos" className="font-semibold underline">Mudar os textos</Link>.
        </p>
      )}
      <Lista pendentes={pendentes} nomes={NOMES_MENSAGEM} />
    </section>
  )
}
