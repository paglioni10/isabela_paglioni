import { desc, eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { AparelhosDigital } from '../../digital'
import Notificacoes from '../../Notificacoes'

export const dynamic = 'force-dynamic'

export default async function Conta() {
  const usuario = await exigirUsuario()
  const aparelhos = await db
    .select({
      id: schema.passkeys.id,
      aparelho: schema.passkeys.aparelho,
      criadoEm: schema.passkeys.criadoEm,
      ultimoUso: schema.passkeys.ultimoUso,
    })
    .from(schema.passkeys)
    .where(eq(schema.passkeys.usuarioId, usuario.id))
    .orderBy(desc(schema.passkeys.criadoEm))

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Conta</h1>
      <div className="mt-5 rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
        <p className="text-lg font-semibold text-gray-900">{usuario.nome}</p>
        <p className="text-base text-gray-500">{usuario.email}</p>
      </div>

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Notificações</h2>
      <div className="mt-3">
        <Notificacoes mostrarEquipe={usuario.papel === 'equipe'} />
      </div>

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Aparelhos com digital</h2>
      <p className="mb-3 mt-1 text-base text-gray-600">Perdeu ou trocou de celular? Remova ele daqui.</p>
      <AparelhosDigital
        aparelhos={aparelhos.map((a) => ({
          ...a,
          criadoEm: a.criadoEm.toISOString(),
          ultimoUso: a.ultimoUso?.toISOString() ?? null,
        }))}
      />

      <form action="/api/auth/sair" method="post" className="mt-10">
        <button className="min-h-14 w-full rounded-2xl bg-white px-6 text-lg font-semibold text-gray-700 ring-1 ring-gray-200 active:bg-gray-50">
          Sair deste aparelho
        </button>
      </form>
    </section>
  )
}
