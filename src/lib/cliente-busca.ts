import 'server-only'
import { and, eq } from 'drizzle-orm'
import { db, schema } from '../db'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Uma cliente da empresa, ou null */
export async function buscarCliente(empresaId: string, id: string) {
  if (!UUID.test(id)) return null
  const [c] = await db
    .select()
    .from(schema.clientes)
    .where(and(eq(schema.clientes.id, id), eq(schema.clientes.empresaId, empresaId)))
  return c ?? null
}
