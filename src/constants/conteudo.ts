// Conteúdo do site (serviços, portfólio, depoimentos e dicas). Para mudar, edite aqui e publique.
// Fotos do portfólio ficam em public/portfolio/ (sem dados de localização).

export type Servico = {
  titulo: string
  descricao: string
  /** Nome do ícone (ver ICONES_SERVICO em components/Services.tsx) */
  icone: 'Video' | 'Baby' | 'Brain' | 'Home' | 'PackageOpen' | 'Wine'
}

/** Ordem em que aparecem na página inicial */
export const SERVICOS: Servico[] = [
  {
    titulo: 'Consultoria Online',
    descricao: 'Orientação personalizada para você organizar seu espaço no seu tempo.',
    icone: 'Video',
  },
  {
    titulo: 'Organização Baby',
    descricao: 'Preparação completa de quarto e enxoval para a chegada do bebê, garantindo praticidade e conforto para os pais.',
    icone: 'Baby',
  },
  {
    titulo: 'Organização Inclusiva',
    descricao: 'Soluções personalizadas para criar ambientes acessíveis e funcionais, adaptados às necessidades específicas de cada pessoa.',
    icone: 'Brain',
  },
  {
    titulo: 'Organização Residencial',
    descricao: 'Transformação de armários, cozinhas e despensas em espaços inteligentes que facilitam a rotina da sua casa.',
    icone: 'Home',
  },
  {
    titulo: 'Pré e Pós Mudança',
    descricao: 'Gestão completa da sua mudança: da embalagem inteligente à organização definitiva no novo lar.',
    icone: 'PackageOpen',
  },
  {
    titulo: 'Recém-casados',
    descricao: 'Organização estratégica da nova casa para que o casal comece esta fase com harmonia e tudo no seu devido lugar.',
    icone: 'Wine',
  },
]

export type FotoPortfolio = { categoria: string; imagem: string; largura: number; altura: number }

/** Ordem em que aparecem no portfólio (o filtro "todos" agrupa por categoria) */
export const PORTFOLIO: FotoPortfolio[] = [
  { categoria: 'Baby', imagem: '/portfolio/baby-1.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Baby', imagem: '/portfolio/baby-2.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Baby', imagem: '/portfolio/baby-3.jpg', largura: 1600, altura: 1200 },
  { categoria: 'Closet', imagem: '/portfolio/closet-1.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Closet', imagem: '/portfolio/closet-2.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Closet', imagem: '/portfolio/closet-3.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Cozinha', imagem: '/portfolio/cozinha-1.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Cozinha', imagem: '/portfolio/cozinha-2.jpg', largura: 1600, altura: 1200 },
  { categoria: 'Cozinha', imagem: '/portfolio/cozinha-3.jpg', largura: 1600, altura: 1200 },
  { categoria: 'Cristaleira', imagem: '/portfolio/cristaleira-1.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Cristaleira', imagem: '/portfolio/cristaleira-2.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Cristaleira', imagem: '/portfolio/cristaleira-3.jpg', largura: 900, altura: 1600 },
  { categoria: 'Despensa', imagem: '/portfolio/despensa-1.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Despensa', imagem: '/portfolio/despensa-2.jpg', largura: 1200, altura: 1600 },
  { categoria: 'Despensa', imagem: '/portfolio/despensa-3.jpg', largura: 1200, altura: 1600 },
]

/** Texto alternativo das fotos (para leitores de tela e Google Imagens) */
const ALT: Record<string, string> = {
  Baby: 'Quarto de bebê organizado',
  Closet: 'Closet organizado',
  Cozinha: 'Cozinha organizada',
  Cristaleira: 'Cristaleira organizada',
  Despensa: 'Despensa organizada',
}
export const altDaFoto = (categoria: string) => `${ALT[categoria] ?? `Ambiente organizado (${categoria})`} por Isa Paglioni`

export type Video = { titulo: string; youtube: string }

/** Depoimentos em vídeo (YouTube Shorts) */
export const DEPOIMENTOS: Video[] = [
  { titulo: 'Cliente Pedra Branca', youtube: 'https://youtube.com/shorts/1kSewsVinJU' },
  { titulo: 'Clientes em geral', youtube: 'https://youtube.com/shorts/oTeb47SJDd4' },
  { titulo: 'Cliente Floripa', youtube: 'https://youtube.com/shorts/yVLU1buz0_Q' },
]

/** Dicas de organização em vídeo (YouTube Shorts) */
export const DICAS: Video[] = [
  { titulo: 'Brinquedos', youtube: 'https://youtube.com/shorts/dirIUSp3Dpk' },
  { titulo: 'Anéis de Guardanapo', youtube: 'https://www.youtube.com/shorts/oAB9TRXEOHs' },
  { titulo: 'Tricôs', youtube: 'https://youtube.com/shorts/RYyvLmcfrlI' },
  { titulo: 'Peças Íntimas', youtube: 'https://youtube.com/shorts/ihbT8AWbrqQ' },
  { titulo: 'Camisas', youtube: 'https://youtube.com/shorts/6KoH5Mm_fAM' },
  { titulo: 'Despensa', youtube: 'https://youtube.com/shorts/ZizughDZ4dI' },
]
