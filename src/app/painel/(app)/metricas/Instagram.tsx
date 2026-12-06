// Aba "Instagram": números da conta e dos posts, coletados todo dia (ver lib/instagram-metricas)
import { and, desc, eq, gte, isNotNull, lte } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { hojeSP, somarDias } from '../../../../lib/datas'
import { Aviso, Barras, Cartoes, diaCurto, diasDoPeriodo, numero } from './partes'

const FORMATOS = { reel: 'Reel', carrossel: 'Carrossel', foto: 'Foto' } as const
const PLURAL = { reel: 'os reels', carrossel: 'os carrosséis', foto: 'as fotos' } as const
const GRANDE_FLORIPA = [
  'Florianópolis',
  'São José',
  'Palhoça',
  'Biguaçu',
  'Santo Amaro da Imperatriz',
  'Governador Celso Ramos',
  'Antônio Carlos',
  'Águas Mornas',
  'São Pedro de Alcântara',
]
const ehGrandeFloripa = (cidade: string) => cidade.endsWith('Santa Catarina') && GRANDE_FLORIPA.includes(cidade.split(',')[0].trim())

type Post = typeof schema.instagramPosts.$inferSelect
const plural = (n: number, um: string, varios: string) => `${numero(n)} ${n === 1 ? um : varios}`

export default async function Instagram({ empresaId, periodo }: { empresaId: string; periodo: number }) {
  const ontem = somarDias(hojeSP(), -1)
  const desde = somarDias(ontem, -(periodo - 1))
  const umAno = new Date(Date.now() - 365 * 86_400_000)
  const { instagramDia: dia, instagramPosts: posts } = schema

  const [linhas, [retrato], doPeriodo, todos] = await Promise.all([
    db.select().from(dia).where(and(eq(dia.empresaId, empresaId), gte(dia.dia, desde), lte(dia.dia, ontem))),
    db.select().from(dia).where(and(eq(dia.empresaId, empresaId), isNotNull(dia.seguidores))).orderBy(desc(dia.dia)).limit(1),
    db.select().from(posts).where(and(eq(posts.empresaId, empresaId), gte(posts.publicadoEm, new Date(`${desde}T00:00:00-03:00`)))).orderBy(desc(posts.publicadoEm)),
    db.select().from(posts).where(eq(posts.empresaId, empresaId)),
  ])

  if (!retrato && linhas.length === 0) return <Aviso>Os números do Instagram aparecem aqui a partir da primeira coleta, feita todo dia às 6h.</Aviso>

  const porDia = new Map(linhas.map((l) => [l.dia, l]))
  const soma = (campo: 'novosSeguidores' | 'visualizacoes' | 'visitasPerfil' | 'cliquesSite') => linhas.reduce((s, l) => s + (l[campo] ?? 0), 0)
  const primeiroDia = linhas.map((l) => l.dia).sort()[0]

  // Comparações: últimos 12 meses; com poucos posts no ano, usa o histórico todo
  const doAno = todos.filter((p) => p.publicadoEm >= umAno)
  const usaAno = doAno.length >= 12
  const base = usaAno ? doAno : todos
  const quando = usaAno ? 'Nos últimos 12 meses' : 'Em todos os posts'

  // Formatos: média de alcance (só formatos com 3 posts ou mais)
  const formatos = (Object.keys(FORMATOS) as (keyof typeof FORMATOS)[])
    .map((f) => {
      const lista = base.filter((p) => p.formato === f && p.alcance !== null)
      return { f, n: lista.length, media: lista.length ? Math.round(lista.reduce((s, p) => s + (p.alcance ?? 0), 0) / lista.length) : 0 }
    })
    .filter((x) => x.n >= 3)
    .sort((a, b) => b.media - a.media)
  const maiorFormato = Math.max(1, ...formatos.map((x) => x.media))
  const melhor = formatos[0]
  const pior = formatos[formatos.length - 1]
  const vezes = melhor && pior && pior.media > 0 ? melhor.media / pior.media : 0

  const melhores = [...base].sort((a, b) => (b.alcance ?? 0) - (a.alcance ?? 0)).slice(0, 5)

  // Cidades: a Meta informa só as cidades com mais seguidores
  const cidades = Object.entries(retrato?.cidades ?? {}).sort((a, b) => b[1] - a[1])
  const totalCidades = cidades.reduce((s, [, v]) => s + v, 0)
  const naRegiao = cidades.filter(([c]) => ehGrandeFloripa(c)).reduce((s, [, v]) => s + v, 0)

  return (
    <>
      <Cartoes
        itens={[
          {
            titulo: 'Seguidores',
            valor: retrato?.seguidores ? numero(retrato.seguidores) : '–',
            detalhe: `${soma('novosSeguidores') >= 0 ? '+' : ''}${numero(soma('novosSeguidores'))} no período`,
          },
          { titulo: 'Visualizações', valor: numero(soma('visualizacoes')) },
          { titulo: 'Visitas ao perfil', valor: numero(soma('visitasPerfil')) },
          { titulo: 'Cliques no link do site', valor: numero(soma('cliquesSite')) },
        ]}
      />
      {primeiroDia && primeiroDia > desde && (
        <p className="mt-2 text-sm text-gray-500">Os números começam em {diaCurto(primeiroDia)}: a Meta só mostra 30 dias para trás, e daqui em diante tudo fica guardado.</p>
      )}

      <Barras
        titulo="Pessoas alcançadas por dia"
        descricao={`Pessoas alcançadas por dia nos últimos ${periodo} dias`}
        legenda="Rosa forte: dias em que alguém clicou no link do site. Cinza: dia sem número."
        dias={diasDoPeriodo(ontem, periodo).map((d) => {
          const l = porDia.get(d)
          return { dia: d, valor: l?.alcance ?? null, forte: (l?.cliquesSite ?? 0) > 0, dica: l ? `${diaCurto(d)}: ${l.alcance ?? 0} pessoas` : `${diaCurto(d)}: sem número` }
        })}
      />

      <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Posts do período</h2>
      {doPeriodo.length === 0 ? (
        <p className="mt-2 text-base text-gray-600">Nenhum post no feed neste período.</p>
      ) : (
        <ul className="mt-3 space-y-2">{doPeriodo.map((p) => <CartaoPost key={p.id} p={p} />)}</ul>
      )}

      {formatos.length > 1 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Qual formato alcança mais</h2>
          {vezes >= 1.5 && (
            <p className="mt-2 text-lg text-gray-700">
              {quando}, {PLURAL[melhor.f]} alcançaram em média {vezes.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes mais pessoas que{' '}
              {PLURAL[pior.f]}.
            </p>
          )}
          <ul className="mt-3 space-y-2 rounded-2xl bg-white p-4 ring-1 ring-pink-100">
            {formatos.map((x) => (
              <li key={x.f}>
                <div className="flex justify-between text-base">
                  <span className="font-semibold text-gray-900">{FORMATOS[x.f]}</span>
                  <span className="tabular-nums text-gray-600">
                    {numero(x.media)} pessoas por post · {x.n} posts
                  </span>
                </div>
                <div className="mt-1 h-3 rounded-full bg-pink-50">
                  <div className="h-3 rounded-full bg-pink-500" style={{ width: `${(x.media / maiorFormato) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {melhores.length > 0 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">Os que mais alcançaram</h2>
          <p className="mt-1 text-base text-gray-500">{quando}.</p>
          <ul className="mt-3 space-y-2">{melhores.map((p) => <CartaoPost key={p.id} p={p} />)}</ul>
        </>
      )}

      {totalCidades > 0 && (
        <>
          <h2 className="mt-8 font-serif text-2xl font-bold text-gray-900">De onde são os seguidores</h2>
          <p className="mt-2 text-lg text-gray-700">
            {Math.round((naRegiao / totalCidades) * 100)}% estão na Grande Florianópolis, entre as cidades que o Instagram informa.
          </p>
          <ul className="mt-3 divide-y divide-pink-50 rounded-2xl bg-white ring-1 ring-pink-100">
            {cidades.slice(0, 8).map(([c, v]) => (
              <li key={c} className="flex justify-between gap-3 px-4 py-3 text-base">
                <span className={`min-w-0 break-words ${ehGrandeFloripa(c) ? 'font-semibold text-pink-800' : 'text-gray-900'}`}>{c.replace(', Santa Catarina', '').replace(' (state)', '')}</span>
                <span className="tabular-nums text-gray-600">{numero(v)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function CartaoPost({ p }: { p: Post }) {
  const linha = p.legenda.split('\n').find((l) => l.trim()) ?? ''
  const conteudo = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- link da Meta, muda todo dia */}
      <img src={`/api/metricas/miniatura/${p.id}`} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl bg-pink-50 object-cover" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-gray-500">
          {FORMATOS[p.formato]} · {p.publicadoEm.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
        <span className="block truncate text-base text-gray-900">{linha || 'Sem legenda'}</span>
        <span className="block text-sm tabular-nums text-gray-600">
          {numero(p.alcance ?? 0)} pessoas · {plural(p.salvos ?? 0, 'salvo', 'salvos')} · {plural(p.compartilhamentos ?? 0, 'envio', 'envios')}
        </span>
      </span>
    </>
  )
  return (
    <li>
      {p.link ? (
        <a href={p.link} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-pink-100 active:bg-pink-50">
          {conteudo}
        </a>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-pink-100">{conteudo}</div>
      )}
    </li>
  )
}
