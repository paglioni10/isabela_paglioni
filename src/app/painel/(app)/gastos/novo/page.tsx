import { exigirUsuario } from '../../../../../lib/sessao'
import { categoriasAtivas, servicosParaEscolher } from '../../../../../lib/financeiro'
import { hojeSP } from '../../../../../lib/datas'
import FormGasto from '../FormGasto'

export const dynamic = 'force-dynamic'

// Lançar gasto: rápido, sem pedir a digital (só registra; ver valores pede)
export default async function NovoGasto({ searchParams }: { searchParams: Promise<{ servico?: string }> }) {
  const { empresaId } = await exigirUsuario()
  const { servico } = await searchParams
  const [categorias, servicos] = await Promise.all([categoriasAtivas(empresaId), servicosParaEscolher(empresaId)])

  return (
    <section>
      <h1 className="mb-6 font-serif text-4xl font-bold text-gray-900">Novo gasto</h1>
      <FormGasto
        categorias={categorias}
        servicos={servicos}
        inicial={{
          valor: '',
          categoriaId: '',
          servicoId: servicos.some((s) => s.id === servico) ? servico! : '',
          dia: hojeSP(),
          descricao: '',
        }}
      />
    </section>
  )
}
