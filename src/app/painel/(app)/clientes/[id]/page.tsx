import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AtSign, Cake, Check, MapPin, MessageCircle, Pencil, Phone, X } from 'lucide-react'
import { exigirUsuario } from '../../../../../lib/sessao'
import { buscarCliente } from '../../../../../lib/cliente-busca'
import { MESES, NOMES_ORIGEM, formatarTelefone, linkWhatsApp } from '../../../../../lib/clientes'
import ConfirmarDigital from '../../AreaProtegida'

export const dynamic = 'force-dynamic'

export default async function FichaCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Cliente" volta={`/painel/clientes/${id}`} />
  const c = await buscarCliente(usuario.empresaId, id)
  if (!c) notFound()

  const primeiroNome = c.nome.split(' ')[0]
  const aniversario =
    c.aniversarioDia && c.aniversarioMes ? `${c.aniversarioDia} de ${MESES[c.aniversarioMes - 1]}${c.anoNascimento ? ` de ${c.anoNascimento}` : ''}` : null
  const endereco = [c.endereco, c.bairro, c.cidade].filter(Boolean).join(', ')

  return (
    <section>
      <div className="flex items-start justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">{c.nome}</h1>
        <Link
          href={`/painel/clientes/${c.id}/editar`}
          aria-label="Editar cliente"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-gray-600 ring-1 ring-pink-100 active:bg-pink-50"
        >
          <Pencil className="h-5 w-5" />
        </Link>
      </div>

      {c.telefone && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          <a
            href={linkWhatsApp(c.telefone, `Oi, ${primeiroNome}! Tudo bem?`)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-green-700 px-4 text-lg font-semibold text-white active:bg-green-800"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            WhatsApp
          </a>
          <a
            href={`tel:+${c.telefone}`}
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-lg font-semibold text-gray-800 ring-1 ring-gray-300 active:bg-gray-50"
          >
            <Phone className="h-5 w-5" aria-hidden="true" />
            Ligar
          </a>
        </div>
      )}

      <dl className="mt-6 divide-y divide-pink-50 rounded-2xl bg-white ring-1 ring-pink-100">
        {c.telefone && <Linha titulo="Telefone">{formatarTelefone(c.telefone)}</Linha>}
        {aniversario && (
          <Linha titulo="Aniversário" icone={<Cake className="h-5 w-5 text-pink-700" aria-hidden="true" />}>
            {aniversario}
            {c.ehMae && <span className="ml-2 rounded-full bg-pink-50 px-2 py-0.5 text-sm text-pink-800">mãe</span>}
          </Linha>
        )}
        {!aniversario && c.ehMae && <Linha titulo="Mãe">Sim (recebe mensagem no Dia das Mães)</Linha>}
        {endereco && (
          <Linha titulo="Endereço" icone={<MapPin className="h-5 w-5 text-pink-700" aria-hidden="true" />}>
            {endereco}
          </Linha>
        )}
        {c.origem && (
          <Linha titulo="Chegou por">
            {NOMES_ORIGEM[c.origem]}
            {c.origemDetalhe && ` (${c.origemDetalhe})`}
          </Linha>
        )}
        {c.instagram && (
          <Linha titulo="Instagram" icone={<AtSign className="h-5 w-5 text-pink-700" aria-hidden="true" />}>
            <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noreferrer" className="text-pink-700 underline">
              @{c.instagram}
            </a>
          </Linha>
        )}
        <Linha titulo="Fotos da casa">
          <Sim valor={c.autorizaImagem} texto={c.autorizaImagem ? 'Autorizou mostrar' : 'Não autorizou (ou não perguntado)'} />
        </Linha>
        <Linha titulo="Marcar nos posts">
          <Sim valor={c.autorizaMarcacao} texto={c.autorizaMarcacao ? 'Autorizou' : 'Não autorizou (ou não perguntado)'} />
        </Linha>
        {c.email && <Linha titulo="E-mail">{c.email}</Linha>}
        {c.observacoes && (
          <Linha titulo="Observações">
            <span className="whitespace-pre-wrap">{c.observacoes}</span>
          </Linha>
        )}
      </dl>
    </section>
  )
}

function Linha({ titulo, icone, children }: { titulo: string; icone?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 px-5 py-3">
      {icone && <span className="mt-1">{icone}</span>}
      <div className="flex-1">
        <dt className="text-sm text-gray-500">{titulo}</dt>
        <dd className="text-lg text-gray-900">{children}</dd>
      </div>
    </div>
  )
}

function Sim({ valor, texto }: { valor: boolean; texto: string }) {
  return (
    <span className="flex items-center gap-2">
      {valor ? <Check className="h-5 w-5 text-green-700" aria-hidden="true" /> : <X className="h-5 w-5 text-gray-400" aria-hidden="true" />}
      {texto}
    </span>
  )
}
