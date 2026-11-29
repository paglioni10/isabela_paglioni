import { notFound } from 'next/navigation'
import { buscarPost, nomeDoFormato } from '../../../../../lib/posts'
import Editor from '../editor/Editor'
import { biblioteca, exigirEquipe, paraCampo } from '../editor/biblioteca'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditarPost({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirEquipe()
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const post = await buscarPost(usuario.empresaId, id)
  if (!post) notFound()

  if (!['rascunho', 'ajuste', 'erro', 'aguardando'].includes(post.status))
    return (
      <section>
        <h1 className="font-serif text-4xl font-bold text-gray-900">{nomeDoFormato(post.formato)}</h1>
        <p className="mt-4 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">
          Este post já foi aprovado ou publicado e não pode mais ser editado.
        </p>
      </section>
    )

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Editar post</h1>
      <Editor
        id={post.id}
        status={post.status}
        feedback={post.feedback}
        erro={post.erro}
        biblioteca={await biblioteca(usuario.empresaId)}
        inicial={{
          formato: post.formato,
          midias: post.midias.map((m) => m.id),
          capaMidiaId: post.capaMidiaId,
          legenda: post.legenda,
          agendadoPara: paraCampo(post.agendadoPara),
          marcacoes: post.marcacoes,
          collab: post.collab,
          motivo: post.motivo ?? '',
        }}
      />
    </section>
  )
}
