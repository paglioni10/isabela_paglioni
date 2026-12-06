// Aba "Site": visitas e cliques no WhatsApp, contados pelo próprio site, sem cookies (ver /api/metricas)
import { and, asc, eq, gte } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { hojeSP, somarDias } from '../../../../lib/datas'
import { Aviso, Barras, Cartoes, Tabela, diaCurto, diasDoPeriodo, numero, pct } from './partes'

const ORIGENS: Record<string, string> = {
  instagram: 'Instagram',
  google: 'Google',
  direto: 'Acesso direto',
  whatsapp: 'WhatsApp',
  facebook: 'Facebook',
  bing: 'Bing',
  ia: 'ChatGPT e outras IAs',
  outro_site: 'Outros sites',
}
const BOTOES: Record<string, string> = {
  topo: 'Topo da página inicial',
  mudanca: 'Seção de mudança',
  contato_telefone: 'Contato (telefone)',
  contato_botao: 'Contato (botão)',
  flutuante: 'Botão flutuante',
  pagina_mudanca: 'Página de mudança',
  pagina_mudanca_final: 'Página de mudança (fim)',
  pagina_organizacao_residencial: 'Página residencial',
  pagina_organizacao_residencial_final: 'Página residencial (fim)',
  pagina_organizacao_baby: 'Página do bebê',
  pagina_organizacao_baby_final: 'Página do bebê (fim)',
}

function somar(linhas: Record<string, number>[]) {
  const total: Record<string, number> = {}
  for (const l of linhas) for (const [k, v] of Object.entries(l)) total[k] = (total[k] ?? 0) + v
  return total
}

export default async function Site({ empresaId, periodo }: { empresaId: string; periodo: number }) {
  const hoje = hojeSP()
  const desde = somarDias(hoje, -(periodo - 1))
  const linhas = await db
    .select()
    .from(schema.metricasDia)
    .where(and(eq(schema.metricasDia.empresaId, empresaId), gte(schema.metricasDia.dia, desde)))
    .orderBy(asc(schema.metricasDia.dia))

  const porDia = new Map(linhas.map((l) => [l.dia, l]))
  const visitas = linhas.reduce((s, l) => s + l.visitas, 0)
  const cliques = linhas.reduce((s, l) => s + l.cliques, 0)
  const visitasOrigem = somar(linhas.map((l) => l.visitasPorOrigem))
  const cliquesOrigem = somar(linhas.map((l) => l.cliquesPorOrigem))
  const botoes = Object.entries(somar(linhas.map((l) => l.cliquesPorLocal))).sort((a, b) => b[1] - a[1])
  const origens = [...new Set([...Object.keys(visitasOrigem), ...Object.keys(cliquesOrigem)])].sort(
    (a, b) => (visitasOrigem[b] ?? 0) - (visitasOrigem[a] ?? 0)
  )

  return (
    <>
      <p className="mt-5 text-lg text-gray-600">Contadas pelo próprio site, sem cookies. Uma visita é uma aba aberta.</p>
      {visitas === 0 && cliques === 0 ? (
        <Aviso>Ainda não há números neste período. A contagem começou em 24/11/2026.</Aviso>
      ) : (
        <>
          <Cartoes
            itens={[
              { titulo: 'Visitas', valor: numero(visitas) },
              { titulo: 'Cliques no WhatsApp', valor: numero(cliques) },
              { titulo: 'Visitas que clicaram', valor: pct(cliques, visitas) },
            ]}
          />
          <Barras
            titulo="Visitas por dia"
            descricao={`Visitas por dia nos últimos ${periodo} dias`}
            legenda="Rosa forte: dias com clique no WhatsApp."
            dias={diasDoPeriodo(hoje, periodo).map((dia) => {
              const l = porDia.get(dia)
              return { dia, valor: l?.visitas ?? 0, forte: (l?.cliques ?? 0) > 0, dica: `${diaCurto(dia)}: ${l?.visitas ?? 0} visitas, ${l?.cliques ?? 0} cliques` }
            })}
          />
          <Tabela
            titulo="De onde vieram"
            colunas={['Origem', 'Visitas', 'Cliques']}
            linhas={origens.map((k) => [ORIGENS[k] ?? k, visitasOrigem[k] ?? 0, cliquesOrigem[k] ?? 0])}
          />
          <Tabela titulo="Qual botão foi clicado" colunas={['Botão', 'Cliques']} linhas={botoes.map(([k, v]) => [BOTOES[k] ?? k, v])} />
        </>
      )}
      <p className="mt-8 text-base text-gray-500">
        Para saber quem veio do Instagram, o link da bio é www.isapaglioni.com.br/?origem=instagram. O app do Instagram nem sempre informa de onde a
        pessoa veio.
      </p>
    </>
  )
}
