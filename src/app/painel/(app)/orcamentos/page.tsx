import Link from 'next/link'
import { desc, eq } from 'drizzle-orm'
import { ChevronRight, FilePlus2, Settings2 } from 'lucide-react'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import ConfirmarDigital from '../AreaProtegida'
import { Valor } from '../financeiro/Olhinho'

export const dynamic = 'force-dynamic'

const { orcamentos, clientes } = schema
const SITUACAO: Record<string, { nome: string; cor: string }> = {
  rascunho: { nome: 'Não enviado', cor: 'text-gray-500' },
  enviado: { nome: 'Enviado', cor: 'text-amber-800' },
  virou_servico: { nome: 'Fechou ✓', cor: 'text-green-800' },
  nao_fechou: { nome: 'Não fechou', cor: 'text-gray-400' },
}

export default async function Orcamentos() {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Orçamentos" volta="/painel/orcamentos" />
  const lista = await db
    .select({ id: orcamentos.id, ano: orcamentos.ano, numero: orcamentos.numero, titulo: orcamentos.titulo, valor: orcamentos.valorCentavos, status: orcamentos.status, cliente: clientes.nome })
    .from(orcamentos)
    .innerJoin(clientes, eq(clientes.id, orcamentos.clienteId))
    .where(eq(orcamentos.empresaId, usuario.empresaId))
    .orderBy(desc(orcamentos.ano), desc(orcamentos.numero))
    .limit(200)
  const enviados = lista.filter((o) => o.status !== 'rascunho')
  const fechados = lista.filter((o) => o.status === 'virou_servico').length

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">Orçamentos</h1>
        <Link href="/painel/orcamentos/novo" className="flex min-h-12 items-center gap-2 rounded-full bg-pink-600 px-4 text-base font-semibold text-white active:bg-pink-700">
          <FilePlus2 className="h-5 w-5" aria-hidden="true" />
          Novo
        </Link>
      </div>
      <Link href="/painel/orcamentos/ajustes" className="mt-3 flex min-h-11 items-center gap-2 text-base font-semibold text-pink-700">
        <Settings2 className="h-5 w-5" aria-hidden="true" />
        Ajustes e modelos por serviço
      </Link>
      {enviados.length > 0 && (
        <p className="mt-3 text-base text-gray-600">
          {fechados} de {enviados.length} {enviados.length === 1 ? 'orçamento enviado fechou' : 'orçamentos enviados fecharam'}.
        </p>
      )}
      {lista.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">Nenhum orçamento ainda. Toque em &ldquo;Novo&rdquo;.</p>
      ) : (
        <ul className="mt-4 divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
          {lista.map((o) => (
            <li key={o.id}>
              <Link href={`/painel/orcamentos/${o.id}`} className="flex min-h-16 items-center gap-3 px-5 py-3 active:bg-pink-50">
                <span className="flex-1">
                  <span className="block text-lg font-semibold text-gray-900">{o.cliente}</span>
                  <span className="block text-sm text-gray-500">
                    nº {o.ano}-{String(o.numero).padStart(3, '0')} · {o.titulo} · <span className={SITUACAO[o.status].cor}>{SITUACAO[o.status].nome}</span>
                  </span>
                </span>
                <span className="text-base tabular-nums text-gray-900">
                  <Valor centavos={o.valor} />
                </span>
                <ChevronRight className="h-5 w-5 text-gray-300" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
