import Editor from '../editor/Editor'
import { biblioteca, exigirEquipe } from '../editor/biblioteca'

export const dynamic = 'force-dynamic'

export default async function NovoPost() {
  const usuario = await exigirEquipe()
  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Novo post</h1>
      <Editor
        id={null}
        status={null}
        feedback={null}
        erro={null}
        biblioteca={await biblioteca(usuario.empresaId)}
        inicial={{ formato: 'carrossel', midias: [], capaMidiaId: null, legenda: '', agendadoPara: '', marcacoes: [], collab: false, motivo: '' }}
      />
    </section>
  )
}
