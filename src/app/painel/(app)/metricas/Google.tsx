// Aba "Google": como o site aparece nas buscas (Search Console), coletado todo dia (ver lib/search-console)
import { and, asc, eq, gte } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { hojeSP, somarDias } from '../../../../lib/datas'
import { Aviso, Barras, Cartoes, Tabela, diaCurto, diasDoPeriodo, numero } from './partes'

const PAGINAS: Record<string, string> = {
  '/': 'Página inicial',
  '/mudanca': 'Mudança',
  '/organizacao-residencial': 'Organização residencial',
  '/organizacao-baby': 'Quarto do bebê',
  '/privacidade': 'Privacidade',
}

function juntar(linhas: Record<string, [number, number]>[]) {
  const total: Record<string, [number, number]> = {}
  for (const l of linhas)
    for (const [k, [c, i]] of Object.entries(l)) {
      const t = (total[k] ??= [0, 0])
      t[0] += c
      t[1] += i
    }
  // Mais cliques primeiro; empate, mais aparições
  return Object.entries(total).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])
}

export default async function Google({ empresaId, periodo }: { empresaId: string; periodo: number }) {
  const ontem = somarDias(hojeSP(), -1)
  const desde = somarDias(ontem, -(periodo - 1))
  const linhas = await db
    .select()
    .from(schema.googleDia)
    .where(and(eq(schema.googleDia.empresaId, empresaId), gte(schema.googleDia.dia, desde)))
    .orderBy(asc(schema.googleDia.dia))

  if (linhas.length === 0) {
    const [algum] = await db.select({ dia: schema.googleDia.dia }).from(schema.googleDia).where(eq(schema.googleDia.empresaId, empresaId)).limit(1)
    return <Aviso>{algum ? 'Sem buscas neste período.' : 'Esta parte ainda está sendo ligada ao Google. Assim que estiver, os números aparecem aqui.'}</Aviso>
  }

  const porDia = new Map(linhas.map((l) => [l.dia, l]))
  const cliques = linhas.reduce((s, l) => s + l.cliques, 0)
  const impressoes = linhas.reduce((s, l) => s + l.impressoes, 0)
  const posicao = impressoes ? linhas.reduce((s, l) => s + (l.posicao ?? 0) * l.impressoes, 0) / impressoes : 0
  const buscas = juntar(linhas.map((l) => l.buscas))
  const paginas = juntar(linhas.map((l) => l.paginas))
  const ultimo = linhas[linhas.length - 1].dia

  return (
    <>
      <p className="mt-5 text-lg text-gray-600">Quantas vezes o site apareceu nas buscas do Google e quantas pessoas clicaram.</p>
      <Cartoes
        itens={[
          { titulo: 'Cliques', valor: numero(cliques) },
          { titulo: 'Aparições', valor: numero(impressoes) },
          { titulo: 'Posição média', valor: posicao ? posicao.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '–' },
        ]}
      />
      <p className="mt-2 text-sm text-gray-500">
        Posição 1 é o primeiro resultado. O Google mostra os números com 2 ou 3 dias de atraso: o último dia aqui é {diaCurto(ultimo)}.
      </p>

      <Barras
        titulo="Aparições por dia"
        descricao={`Aparições no Google por dia nos últimos ${periodo} dias`}
        legenda="Rosa forte: dias com clique."
        dias={diasDoPeriodo(ontem, periodo).map((d) => {
          const l = porDia.get(d)
          return { dia: d, valor: l ? l.impressoes : d > ultimo ? null : 0, forte: (l?.cliques ?? 0) > 0, dica: `${diaCurto(d)}: ${l?.impressoes ?? 0} aparições, ${l?.cliques ?? 0} cliques` }
        })}
      />

      <Tabela
        titulo="O que as pessoas buscaram"
        colunas={['Busca', 'Cliques', 'Aparições']}
        linhas={buscas.slice(0, 15).map(([k, [c, i]]) => [k, c, i])}
        vazio="O Google esconde as buscas feitas por poucas pessoas. Com mais visitas, elas aparecem aqui."
      />
      <Tabela titulo="Páginas que apareceram" colunas={['Página', 'Cliques', 'Aparições']} linhas={paginas.slice(0, 10).map(([k, [c, i]]) => [PAGINAS[k] ?? k, c, i])} />
    </>
  )
}
