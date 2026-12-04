import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AtSign, CalendarPlus, Cake, Check, ChevronRight, FileText, MapPin, MessageCircle, Pencil, Phone, X } from 'lucide-react'
import { and, desc, eq } from 'drizzle-orm'
import { db, schema } from '../../../../../db'
import { historicoDaCliente, periodicidadePorExtenso } from '../../../../../lib/historico'
import { NOMES_STATUS } from '../../../../../lib/agenda'
import { diaCurto, hojeSP, horaSP, partesSP } from '../../../../../lib/datas'
import Ir from '../../Ir'
import { exigirUsuario } from '../../../../../lib/sessao'
import { buscarCliente } from '../../../../../lib/cliente-busca'
import { MESES, NOMES_ORIGEM, formatarTelefone, linkWhatsApp } from '../../../../../lib/clientes'
import ConfirmarDigital from '../../AreaProtegida'
import { NOMES_MENSAGEM } from '../../../../../lib/relacionamento'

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
  const h = await historicoDaCliente(usuario.empresaId, c.id)
  const orcs = await db
    .select({ id: schema.orcamentos.id, ano: schema.orcamentos.ano, numero: schema.orcamentos.numero, titulo: schema.orcamentos.titulo, status: schema.orcamentos.status })
    .from(schema.orcamentos)
    .where(eq(schema.orcamentos.clienteId, c.id))
    .orderBy(desc(schema.orcamentos.criadoEm))
    .limit(10)
  const mensagens = await db
    .select({ id: schema.contatos.id, chave: schema.contatos.chave, quando: schema.contatos.criadoEm })
    .from(schema.contatos)
    .where(and(eq(schema.contatos.clienteId, c.id), eq(schema.contatos.resultado, 'enviado')))
    .orderBy(desc(schema.contatos.criadoEm))
    .limit(8)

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

      <div className="mt-5 rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
        <p className="text-lg text-gray-900">
          <strong>{h.feitos === 0 ? 'Nenhum serviço feito ainda' : `${h.feitos} ${h.feitos === 1 ? 'serviço feito' : 'serviços feitos'}`}</strong>
          {h.mediaDias && <> · volta {periodicidadePorExtenso(h.mediaDias)}</>}
        </p>
        {h.ultimo && (
          <p className="mt-1 text-base text-gray-600">
            Último: {h.ultimo.tipo ?? 'serviço'} em {diaCurto(partesSP(h.ultimo.inicio).dia)}/{partesSP(h.ultimo.inicio).dia.slice(0, 4)}
          </p>
        )}
        {h.proximo && (
          <p className="mt-1 text-base font-semibold text-pink-800">
            Próximo: {h.proximo.tipo ?? 'serviço'} em {diaCurto(partesSP(h.proximo.inicio).dia)}, {horaSP(h.proximo.inicio)}
          </p>
        )}
        {h.retorno && (
          <p className={`mt-2 rounded-xl px-3 py-2 text-base ${h.retorno <= hojeSP() ? 'bg-amber-50 text-amber-900' : 'bg-pink-50/60 text-gray-700'}`}>
            {h.retorno <= hojeSP()
              ? `Boa hora de oferecer um novo serviço ou manutenção (desde ${diaCurto(h.retorno)}).`
              : `Boa hora para oferecer de novo: a partir de ${diaCurto(h.retorno)}/${h.retorno.slice(0, 4)}.`}
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            href={`/painel/agenda/novo?cliente=${c.id}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-pink-600 px-3 text-base font-semibold text-white active:bg-pink-700"
          >
            <CalendarPlus className="h-5 w-5" aria-hidden="true" />
            Marcar serviço
          </Link>
          <Link
            href={`/painel/orcamentos/novo?cliente=${c.id}`}
            className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white px-3 text-base font-semibold text-pink-800 ring-1 ring-pink-200 active:bg-pink-50"
          >
            <FileText className="h-5 w-5" aria-hidden="true" />
            Orçamento
          </Link>
        </div>
        {orcs.length > 0 && (
          <ul className="mt-4 space-y-1 border-t border-pink-50 pt-3">
            {orcs.map((o) => (
              <li key={o.id}>
                <Link href={`/painel/orcamentos/${o.id}`} className="flex min-h-11 items-center gap-2 text-base text-gray-700">
                  <FileText className="h-4 w-4 text-gray-400" aria-hidden="true" />
                  <span className="flex-1">
                    Orçamento nº {o.ano}-{String(o.numero).padStart(3, '0')} · {o.titulo}
                  </span>
                  <span className="text-sm text-gray-500">{({ rascunho: 'não enviado', enviado: 'enviado', virou_servico: 'fechou', nao_fechou: 'não fechou' } as Record<string, string>)[o.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {mensagens.length > 0 && (
          <ul className="mt-4 space-y-1 border-t border-pink-50 pt-3">
            {mensagens.map((m) => (
              <li key={m.id} className="flex min-h-9 items-center gap-2 text-base text-gray-700">
                <MessageCircle className="h-4 w-4 text-green-700" aria-hidden="true" />
                <span className="flex-1">{NOMES_MENSAGEM[m.chave]}</span>
                <span className="text-sm text-gray-500">
                  {diaCurto(partesSP(m.quando).dia)}/{partesSP(m.quando).dia.slice(0, 4)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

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
      {endereco && (
        <div className="mt-2">
          <Ir endereco={endereco} />
        </div>
      )}

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Histórico</h2>
      {h.lista.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum serviço marcado com ela ainda.</p>
      ) : (
        <ul className="mt-3 divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
          {h.lista.map((s) => {
            const dia = partesSP(s.inicio).dia
            return (
              <li key={s.id}>
                <Link href={`/painel/agenda/${s.id}`} className="flex min-h-14 items-center gap-3 px-5 py-3 active:bg-pink-50">
                  <span className="w-24 shrink-0 text-base tabular-nums text-gray-600">
                    {diaCurto(dia)}/{dia.slice(2, 4)}
                  </span>
                  <span className={`flex-1 text-lg ${s.status === 'cancelado' ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                    {s.tipo ?? 'Serviço'}
                  </span>
                  <span
                    className={`text-sm ${s.status === 'finalizado' ? 'text-green-700' : s.status === 'cancelado' ? 'text-gray-400' : 'text-pink-700'}`}
                  >
                    {NOMES_STATUS[s.status]}
                  </span>
                  <ChevronRight className="h-5 w-5 text-gray-300" aria-hidden="true" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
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
