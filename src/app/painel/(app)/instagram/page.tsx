import Link from 'next/link'
import { ExternalLink, Pencil, Plus } from 'lucide-react'
import { exigirUsuario } from '../../../../lib/sessao'
import { listarPosts, nomeDoFormato, quando } from '../../../../lib/posts'
import AutoAtualizar from './AutoAtualizar'
import CartaoAprovar from './CartaoAprovar'

export const dynamic = 'force-dynamic'

const ROTULO_EQUIPE: Record<string, string> = {
  rascunho: 'Rascunho',
  ajuste: 'Ajuste pedido',
  erro: 'Erro ao publicar',
}

export default async function Instagram() {
  const usuario = await exigirUsuario()
  const [paraAprovar, agendados, publicados, daEquipe] = await Promise.all([
    listarPosts(usuario.empresaId, ['aguardando']),
    listarPosts(usuario.empresaId, ['aprovado', 'publicando'], { limite: 10 }),
    listarPosts(usuario.empresaId, ['publicado'], {
      limite: 5,
      maisRecentesPrimeiro: true,
    }),
    usuario.papel === 'equipe' ? listarPosts(usuario.empresaId, ['ajuste', 'erro', 'rascunho']) : Promise.resolve([]),
  ])

  return (
    <section>
      <AutoAtualizar />
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-serif text-4xl font-bold text-gray-900">Instagram</h1>
        {usuario.papel === 'equipe' && (
          <Link
            href="/painel/instagram/novo"
            className="flex min-h-12 items-center gap-2 rounded-full bg-pink-600 px-4 text-base font-semibold text-white active:bg-pink-700"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            Novo post
          </Link>
        )}
      </div>

      <h2 className="mt-6 font-serif text-2xl font-bold text-gray-900">Para aprovar</h2>
      {paraAprovar.length === 0 ? (
        <p className="mt-2 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">
          Nada para aprovar agora. Quando chegar post novo, aparece aqui.
        </p>
      ) : (
        <div className="mt-3 space-y-5">
          {paraAprovar.map((p) => (
            <div key={`${p.id}-${p.versao}`}>
              {usuario.papel === 'equipe' && (
                <Link
                  href={`/painel/instagram/${p.id}`}
                  className="mb-2 flex min-h-11 items-center gap-2 px-1 text-base font-semibold text-pink-700"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Editar (equipe)
                </Link>
              )}
              <CartaoAprovar
                id={p.id}
                formato={nomeDoFormato(p.formato)}
                quando={quando(p.agendadoPara)}
                legenda={p.legenda}
                motivo={p.motivo}
                marcacoes={p.marcacoes}
                collab={p.collab}
                ehStory={p.formato === 'story'}
                midias={p.midias}
              />
            </div>
          ))}
        </div>
      )}

      {daEquipe.length > 0 && (
        <>
          <h2 className="mt-10 font-serif text-2xl font-bold text-gray-900">Com a equipe</h2>
          <ul className="mt-3 space-y-2">
            {daEquipe.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/painel/instagram/${p.id}`}
                  className="block rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100 active:bg-pink-50"
                >
                  <p className="text-base">
                    <span className="font-semibold text-pink-800">{ROTULO_EQUIPE[p.status]}</span> · {nomeDoFormato(p.formato)} ·{' '}
                    {quando(p.agendadoPara)}
                  </p>
                  <p className="truncate text-base text-gray-600">{p.legenda.split('\n')[0] || 'Sem legenda'}</p>
                  {p.status === 'ajuste' && p.feedback && <p className="mt-1 text-base text-gray-800">“{p.feedback}”</p>}
                  {p.status === 'erro' && p.erro && <p className="mt-1 text-base text-pink-800">{p.erro}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-10 font-serif text-2xl font-bold text-gray-900">Agendados</h2>
      {agendados.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum post aprovado esperando a hora de sair.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {agendados.map((p) => (
            <li key={p.id} className="rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100">
              <p className="text-base font-semibold text-gray-900">
                {nomeDoFormato(p.formato)} · {p.status === 'publicando' ? 'publicando agora…' : quando(p.agendadoPara)}
              </p>
              <p className="truncate text-base text-gray-600">{p.legenda.split('\n')[0] || 'Sem legenda'}</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 font-serif text-2xl font-bold text-gray-900">Publicados</h2>
      {publicados.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum post publicado pelo painel novo ainda.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {publicados.map((p) => (
            <li key={p.id}>
              <a
                href={p.permalink ?? undefined}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3 ring-1 ring-pink-100 active:bg-pink-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-gray-900">
                    {nomeDoFormato(p.formato)} · {quando(p.publicadoEm)}
                  </span>
                  <span className="block truncate text-base text-gray-600">{p.legenda.split('\n')[0] || 'Sem legenda'}</span>
                </span>
                {p.permalink && <ExternalLink className="h-5 w-5 shrink-0 text-gray-500" aria-label="Abrir no Instagram" />}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
