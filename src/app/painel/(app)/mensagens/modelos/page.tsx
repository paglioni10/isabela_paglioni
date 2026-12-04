import { exigirUsuario } from '../../../../../lib/sessao'
import { lerModelosMensagem, NOMES_MENSAGEM } from '../../../../../lib/relacionamento'
import { CHAVES_MENSAGEM } from '../../../../../db/schema'
import { FormLink, FormModeloMensagem } from './Formularios'

export const dynamic = 'force-dynamic'

const QUANDO: Record<string, string> = {
  aniversario: 'No dia do aniversário (aparece até 2 dias depois, se não mandar)',
  natal: 'De 20 a 25 de dezembro, para todas as clientes com WhatsApp',
  ano_novo: 'De 29 de dezembro a 1º de janeiro, para todas',
  dia_maes: 'Nos 3 dias antes do Dia das Mães e no dia, só para quem é mãe',
  dia_mulher: 'De 6 a 8 de março, para todas',
  pos_avaliacao: 'Depois de finalizar um serviço',
  pos_casa_nova: 'Depois de finalizar uma mudança',
  reativar: 'Quando passa da época de a cliente voltar (pela periodicidade dela ou do tipo de serviço)',
}

export default async function ModelosMensagem() {
  const usuario = await exigirUsuario()
  const { modelos, linkAvaliacao } = await lerModelosMensagem(usuario.empresaId)

  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">Textos das mensagens</h1>
      <p className="mt-1 text-base text-gray-600">
        Onde estiver <strong>{'{nome}'}</strong>, entra o primeiro nome da cliente. Antes de enviar, você ainda pode mudar o texto de cada uma.
      </p>
      <div className="mt-5">
        <FormLink inicial={linkAvaliacao ?? ''} />
      </div>
      <div className="mt-6 space-y-2">
        {CHAVES_MENSAGEM.map((chave) => {
          const m = modelos.get(chave)
          if (!m) return null
          return <FormModeloMensagem key={m.id} id={m.id} nome={NOMES_MENSAGEM[chave]} quando={QUANDO[chave]} inicial={{ texto: m.texto, ativo: m.ativo, diasDepois: m.diasDepois }} />
        })}
      </div>
    </section>
  )
}
