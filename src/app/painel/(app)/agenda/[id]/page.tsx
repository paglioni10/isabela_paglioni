import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Lock, MapPin, MessageCircle, Pencil, User } from 'lucide-react'
import { exigirUsuario } from '../../../../../lib/sessao'
import { NOMES_STATUS, buscarServico } from '../../../../../lib/agenda'
import { linkWhatsApp } from '../../../../../lib/clientes'
import { diaPorExtenso, horaSP, partesSP, reais } from '../../../../../lib/datas'
import { and, asc, eq } from 'drizzle-orm'
import { Camera, Play } from 'lucide-react'
import { db, schema } from '../../../../../db'
import { linkDeLeitura } from '../../../../../lib/r2'
import AcoesServico from './Acoes'
import Finalizar from './Finalizar'
import Ir from '../../Ir'
import { VerComDigital } from '../../AreaProtegida'
import Dinheiro from './Dinheiro'
import { gastosDoServico } from '../../../../../lib/financeiro'

export const dynamic = 'force-dynamic'

export default async function Servico({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirUsuario()
  const s = await buscarServico(usuario.empresaId, (await params).id)
  if (!s) notFound()

  // Fotos e vídeos do serviço, primeiro os do antes
  const arquivos = await db
    .select({ id: schema.midias.id, chave: schema.midias.chave, tipo: schema.midias.tipo, momento: schema.midias.momento })
    .from(schema.midias)
    .where(and(eq(schema.midias.servicoId, s.id), eq(schema.midias.estado, 'pronta')))
    .orderBy(asc(schema.midias.criadoEm))
  const fotos = await Promise.all(
    arquivos
      .sort((a, b) => (a.momento === 'antes' ? -1 : 0) - (b.momento === 'antes' ? -1 : 0))
      .map(async (m) => ({ ...m, url: await linkDeLeitura(m.chave) }))
  )

  const inicio = partesSP(s.inicio)
  const fim = s.fim ? partesSP(s.fim) : null
  const quando =
    fim && fim.dia !== inicio.dia
      ? `De ${diaPorExtenso(inicio.dia)}, ${inicio.hora}, até ${diaPorExtenso(fim.dia)}, ${fim.hora}`
      : `${diaPorExtenso(inicio.dia)}, ${horaSP(s.inicio)}${fim ? ` às ${fim.hora}` : ''}`
  const primeiroNome = s.cliente.split(' ')[0]

  return (
    <section>
      <p className="text-base font-semibold uppercase tracking-[0.14em] text-pink-700">{s.tipo ?? 'Serviço'}</p>
      <div className="mt-1 flex items-start justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">{s.cliente}</h1>
        {s.status !== 'cancelado' && (
          <Link
            href={`/painel/agenda/${s.id}/editar`}
            aria-label="Editar serviço"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-gray-600 ring-1 ring-pink-100 active:bg-pink-50"
          >
            <Pencil className="h-5 w-5" />
          </Link>
        )}
      </div>
      <p className="mt-2 text-lg text-gray-700 first-letter:uppercase">{quando}</p>
      {s.status !== 'marcado' && (
        <p
          className={`mt-3 inline-block rounded-full px-3 py-1 text-base font-semibold ${
            s.status === 'finalizado' ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {NOMES_STATUS[s.status]}
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2">
        {s.telefone && (
          <a
            href={linkWhatsApp(s.telefone, `Oi, ${primeiroNome}! Tudo certo para ${diaPorExtenso(inicio.dia)}, às ${inicio.hora}?`)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-green-700 px-4 text-lg font-semibold text-white active:bg-green-800"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            WhatsApp
          </a>
        )}
        <Link
          href={`/painel/clientes/${s.clienteId}`}
          className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-lg font-semibold text-gray-800 ring-1 ring-gray-300 active:bg-gray-50"
        >
          <User className="h-5 w-5" aria-hidden="true" />
          Ficha
        </Link>
      </div>
      {s.endereco && s.status === 'marcado' && (
        <div className="mt-2">
          <Ir endereco={s.endereco} />
        </div>
      )}

      <dl className="mt-6 divide-y divide-pink-50 rounded-2xl bg-white ring-1 ring-pink-100">
        {s.endereco && (
          <div className="flex gap-3 px-5 py-3">
            <MapPin className="mt-1 h-5 w-5 text-pink-700" aria-hidden="true" />
            <div>
              <dt className="text-sm text-gray-500">Endereço</dt>
              <dd className="text-lg text-gray-900">{s.endereco}</dd>
            </div>
          </div>
        )}
        {s.assistentes && (
          <div className="px-5 py-3">
            <dt className="text-sm text-gray-500">Assistentes</dt>
            <dd className="text-lg text-gray-900">{s.assistentes}</dd>
          </div>
        )}
        {s.observacoes && (
          <div className="px-5 py-3">
            <dt className="text-sm text-gray-500">Observações</dt>
            <dd className="whitespace-pre-wrap text-lg text-gray-900">{s.observacoes}</dd>
          </div>
        )}
      </dl>

      <Finalizar id={s.id} status={s.status} />

      {/* Dinheiro: valor, recebimento e gastos. Só com a digital (opção C). */}
      {s.status !== 'cancelado' &&
        (usuario.confirmado ? (
          <Dinheiro
            servicoId={s.id}
            valorCentavos={s.valorCentavos}
            recebidoEm={s.recebidoEm?.toISOString() ?? null}
            formaPagamento={s.formaPagamento}
            gastos={(await gastosDoServico(usuario.empresaId, s.id)).map((g) => ({ ...g, dia: String(g.dia) }))}
          />
        ) : (
          <section className="mt-8 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
            <span className="flex items-center gap-2 text-lg text-gray-700">
              <Lock className="h-5 w-5 text-gray-500" aria-hidden="true" />
              Dinheiro do serviço
            </span>
            <VerComDigital />
          </section>
        ))}

      {s.status !== 'cancelado' && (
        <section className="mt-8">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-bold text-gray-900">Fotos e vídeos</h2>
            <Link href={`/painel/fotos?servico=${s.id}`} className="flex min-h-11 items-center gap-2 text-base font-semibold text-pink-700">
              <Camera className="h-5 w-5" aria-hidden="true" />
              Enviar
            </Link>
          </div>
          {fotos.length === 0 ? (
            <p className="mt-2 text-base text-gray-600">Nenhuma ainda.</p>
          ) : (
            <ul className="mt-3 grid grid-cols-3 gap-1.5">
              {fotos.map((m) => (
                <li key={m.id} className="relative aspect-square overflow-hidden rounded-xl bg-pink-50">
                  {m.tipo === 'foto' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt={m.momento ? `Foto do ${m.momento}` : 'Foto do serviço'} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <>
                      <video src={`${m.url}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                      <Play className="absolute bottom-2 right-2 h-5 w-5 fill-white text-white drop-shadow" aria-label="Vídeo" />
                    </>
                  )}
                  {m.momento && (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
                      {m.momento}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <AcoesServico id={s.id} status={s.status} />
    </section>
  )
}
