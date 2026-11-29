import { eq, isNotNull, and } from 'drizzle-orm'
import { db, schema } from '../../../../../db'
import { exigirUsuario } from '../../../../../lib/sessao'
import ConfirmarDigital from '../../AreaProtegida'
import Importar from './Importar'

export const dynamic = 'force-dynamic'

export default async function ImportarContatos() {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return <ConfirmarDigital area="Importar contatos" volta="/painel/clientes/importar" />

  // Para marcar quem já está no painel e não cadastrar duas vezes
  const cadastradas = await db
    .select({ telefone: schema.clientes.telefone })
    .from(schema.clientes)
    .where(and(eq(schema.clientes.empresaId, usuario.empresaId), isNotNull(schema.clientes.telefone)))

  return (
    <section>
      <h1 className="mb-5 font-serif text-4xl font-bold text-gray-900">Importar contatos</h1>
      <Importar telefonesCadastrados={cadastradas.map((c) => c.telefone!)} />
    </section>
  )
}
