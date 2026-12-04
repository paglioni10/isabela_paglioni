import { desc, eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { AparelhosDigital } from '../../digital'
import Notificacoes from '../../Notificacoes'
import Sair from './Sair'
import Link from 'next/link'
import { ChevronRight, ListChecks, MessageCircle } from 'lucide-react'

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

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Ajustes</h2>
      <Link
        href="/painel/tipos"
        className="mt-3 flex min-h-14 items-center gap-3 rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100 active:bg-pink-50"
      >
        <ListChecks className="h-5 w-5 text-pink-700" aria-hidden="true" />
        <span className="flex-1 text-lg text-gray-900">Tipos de serviço</span>
        <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
      </Link>
      <Link
        href="/painel/orcamentos/ajustes"
        className="mt-2 flex min-h-14 items-center gap-3 rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100 active:bg-pink-50"
      >
        <ListChecks className="h-5 w-5 text-pink-700" aria-hidden="true" />
        <span className="flex-1 text-lg text-gray-900">Orçamento: ajustes e modelos</span>
        <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
      </Link>
      <Link
        href="/painel/mensagens/modelos"
        className="mt-2 flex min-h-14 items-center gap-3 rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100 active:bg-pink-50"
      >
        <MessageCircle className="h-5 w-5 text-pink-700" aria-hidden="true" />
        <span className="flex-1 text-lg text-gray-900">Textos das mensagens</span>
        <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
      </Link>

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

      <Sair />
    </section>
  )
}
