import Link from 'next/link'
import { and, asc, eq, ilike, or, sql } from 'drizzle-orm'
import { ChevronRight, Contact, Search, UserPlus } from 'lucide-react'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { formatarTelefone, normalizar } from '../../../../lib/clientes'
import ConfirmarDigital from '../AreaProtegida'

export const dynamic = 'force-dynamic'

const { clientes, servicos } = schema

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  // Dados pessoais das clientes: pede a digital de novo (opção C)
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Clientes" volta="/painel/clientes" />

  const q = ((await searchParams).q ?? '').trim().slice(0, 60)
  const termo = normalizar(q)
  const digitos = q.replace(/\D/g, '')
  // Busca única: nome (sem acento), telefone ou bairro
  const filtroBusca = termo
    ? or(
        ilike(clientes.nomeBusca, `%${termo}%`),
        sql`translate(lower(coalesce(${clientes.bairro}, '')), 'áàâãéêíóôõúç', 'aaaaeeiooouc') like ${`%${termo}%`}`,
        ...(digitos.length >= 4 ? [ilike(clientes.telefone, `%${digitos}%`)] : [])
      )
    : undefined

  const lista = await db
    .select({
      id: clientes.id,
      nome: clientes.nome,
      bairro: clientes.bairro,
      telefone: clientes.telefone,
      servicos: sql<number>`(select count(*)::int from ${servicos} s where s.cliente_id = ${clientes.id} and s.status = 'finalizado')`,
    })
    .from(clientes)
    .where(and(eq(clientes.empresaId, usuario.empresaId), filtroBusca))
    .orderBy(asc(clientes.nomeBusca))
    .limit(300)

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">Clientes</h1>
        <Link
          href="/painel/clientes/nova"
          className="flex min-h-12 items-center gap-2 rounded-full bg-pink-600 px-4 text-base font-semibold text-white active:bg-pink-700"
        >
          <UserPlus className="h-5 w-5" aria-hidden="true" />
          Nova
        </Link>
      </div>

      <Link href="/painel/clientes/importar" className="mt-3 flex min-h-11 items-center gap-2 text-base font-semibold text-pink-700">
        <Contact className="h-5 w-5" aria-hidden="true" />
        Importar dos contatos do celular
      </Link>

      <form role="search" className="relative mt-3">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Nome, telefone ou bairro"
          aria-label="Buscar cliente por nome, telefone ou bairro"
          className="w-full rounded-2xl border border-pink-200 bg-white py-3 pl-12 pr-4 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200"
        />
      </form>

      {lista.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">
          {q ? `Ninguém encontrado para "${q}".` : 'Nenhuma cliente cadastrada ainda. Toque em "Nova" para cadastrar.'}
        </p>
      ) : (
        <>
          <p className="mt-4 text-base text-gray-500">
            {lista.length} {lista.length === 1 ? 'cliente' : 'clientes'}
            {q && ` para "${q}"`}
          </p>
          <ul className="mt-2 divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
            {lista.map((c) => (
              <li key={c.id}>
                <Link href={`/painel/clientes/${c.id}`} className="flex min-h-16 items-center gap-3 px-5 py-3 active:bg-pink-50">
                  <span className="flex-1">
                    <span className="block text-lg font-semibold text-gray-900">{c.nome}</span>
                    <span className="block text-base text-gray-500">
                      {[c.bairro, formatarTelefone(c.telefone), c.servicos ? `${c.servicos} ${c.servicos === 1 ? 'serviço' : 'serviços'}` : null]
                        .filter(Boolean)
                        .join(' · ') || 'Sem detalhes'}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
