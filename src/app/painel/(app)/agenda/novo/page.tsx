import { exigirUsuario } from '../../../../../lib/sessao'
import { opcoesDoFormulario } from '../../../../../lib/agenda'
import { hojeSP } from '../../../../../lib/datas'
import FormServico from '../FormServico'

export const dynamic = 'force-dynamic'

type Parametros = {
  cliente?: string
  dia?: string
  /** Vindos da voz ("Corrigir"): o formulário abre já preenchido */
  hora?: string
  tipo?: string
  endereco?: string
  valor?: string
  assistentes?: string
  /** Nome de cliente nova falada na voz */
  nova?: string
}

export default async function NovoServico({ searchParams }: { searchParams: Promise<Parametros> }) {
  const usuario = await exigirUsuario()
  const p = await searchParams
  const { clientes, tipos } = await opcoesDoFormulario(usuario.empresaId)
  const daFicha = clientes.find((c) => c.id === p.cliente)
  const texto = (v?: string, max = 300) => (v ?? '').slice(0, max)

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Marcar serviço</h1>
      <FormServico
        id={null}
        clientes={clientes}
        tipos={tipos}
        valorOculto={false}
        inicial={{
          clienteId: daFicha?.id ?? '',
          novaCliente: !daFicha && p.nova ? { nome: texto(p.nova, 120), telefone: '' } : null,
          tipoId: tipos.some((t) => t.id === p.tipo) ? p.tipo! : '',
          dia: p.dia && /^\d{4}-\d{2}-\d{2}$/.test(p.dia) ? p.dia : hojeSP(),
          horaInicio: p.hora && /^\d{2}:\d{2}$/.test(p.hora) ? p.hora : '08:00',
          diaFim: '',
          horaFim: '',
          endereco: texto(p.endereco) || daFicha?.endereco || '',
          valor: p.valor && /^\d+(\.\d+)?$/.test(p.valor) ? Number(p.valor).toLocaleString('pt-BR') : '',
          assistentes: texto(p.assistentes, 200),
          observacoes: '',
        }}
      />
    </section>
  )
}
