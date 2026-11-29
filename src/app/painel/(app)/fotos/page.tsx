import { and, desc, eq } from 'drizzle-orm'
import { Play } from 'lucide-react'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { linkDeLeitura } from '../../../../lib/r2'
import Enviar from './Enviar'

export const dynamic = 'force-dynamic'

// Fotos e vídeos enviados. Mais tarde, cada envio vai ficar ligado a um serviço e a uma cliente.
export default async function Fotos() {
  const usuario = await exigirUsuario()
  const recentes = await db
    .select({ id: schema.midias.id, chave: schema.midias.chave, tipo: schema.midias.tipo })
    .from(schema.midias)
    .where(and(eq(schema.midias.empresaId, usuario.empresaId), eq(schema.midias.estado, 'pronta')))
    .orderBy(desc(schema.midias.criadoEm))
    .limit(30)
  const comLink = await Promise.all(recentes.map(async (m) => ({ ...m, url: await linkDeLeitura(m.chave) })))

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Fotos e vídeos</h1>
      <p className="mb-5 mt-2 text-lg text-gray-600">As fotos são reduzidas no celular antes de enviar, para economizar internet.</p>
      <Enviar />

      <h2 className="mt-10 font-serif text-2xl font-bold text-gray-900">Enviados</h2>
      {comLink.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nada enviado ainda.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-3 gap-1.5">
          {comLink.map((m) => (
            <li key={m.id} className="relative aspect-square overflow-hidden rounded-xl bg-pink-50">
              {m.tipo === 'foto' ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : (
                <>
                  <video src={`${m.url}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                  <Play className="absolute bottom-2 right-2 h-5 w-5 fill-white text-white drop-shadow" aria-label="Vídeo" />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
