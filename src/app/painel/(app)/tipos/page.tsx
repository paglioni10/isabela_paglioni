import { asc, eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import Tipos from './Tipos'

export const dynamic = 'force-dynamic'

export default async function TiposDeServico() {
  const { empresaId } = await exigirUsuario()
  const tipos = await db
    .select({ id: schema.tiposServico.id, nome: schema.tiposServico.nome, retornoDias: schema.tiposServico.retornoDias, ativo: schema.tiposServico.ativo })
    .from(schema.tiposServico)
    .where(eq(schema.tiposServico.empresaId, empresaId))
    .orderBy(asc(schema.tiposServico.ordem), asc(schema.tiposServico.nome))

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Tipos de serviço</h1>
      <p className="mb-5 mt-2 text-lg text-gray-600">
        Aparecem na agenda, nesta ordem. Esconder não apaga: os serviços antigos continuam com o tipo.
      </p>
      <Tipos tipos={tipos} />
    </section>
  )
}
