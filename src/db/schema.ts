// Tabelas do painel. Toda tabela de dados tem "empresaId": hoje só existe a
// empresa da Isa, mas o banco já nasce pronto para atender outras profissionais.
//
// IDs são UUID gerados também no celular: assim o app consegue criar registros
// sem internet e enviar depois, sem trocar de ID no caminho.
//
// Depois de mudar este arquivo: npm run db:gerar e npm run db:migrar.

import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

const id = () => uuid().primaryKey().defaultRandom()
const criadoEm = () => timestamp({ withTimezone: true }).notNull().defaultNow()
const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' })

// ── Empresas e pessoas ──────────────────────────────────────────────

export const empresas = pgTable('empresas', {
  id: id(),
  nome: text().notNull(),
  criadoEm: criadoEm(),
})

/** Quem pode entrar no painel. Só entra quem estiver aqui (login pelo Google). */
export const usuarios = pgTable(
  'usuarios',
  {
    id: id(),
    empresaId: empresaId(),
    email: text().notNull(),
    nome: text().notNull(),
    /** dona: a profissional; equipe: quem produz o conteúdo (recebe os avisos técnicos) */
    papel: text({ enum: ['dona', 'equipe'] }).notNull(),
    criadoEm: criadoEm(),
    ultimoAcesso: timestamp({ withTimezone: true }),
  },
  (t) => [uniqueIndex('usuarios_email_unico').on(sql`lower(${t.email})`)]
)

/**
 * Sessões de login. O cookie guarda um código aleatório; aqui fica só o hash dele,
 * então quem ler o banco não consegue se passar por ninguém.
 */
export const sessoes = pgTable(
  'sessoes',
  {
    tokenHash: text().primaryKey(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    criadoEm: criadoEm(),
    expiraEm: timestamp({ withTimezone: true }).notNull(),
    /** Última confirmação com a digital: libera financeiro e dados das clientes por alguns minutos */
    confirmadoEm: timestamp({ withTimezone: true }),
    aparelho: text(),
  },
  (t) => [index('sessoes_usuario').on(t.usuarioId)]
)

/** Chaves de acesso (digital, rosto ou PIN do celular), uma por aparelho */
export const passkeys = pgTable(
  'passkeys',
  {
    /** ID da credencial, em base64url */
    id: text().primaryKey(),
    usuarioId: uuid()
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    chavePublica: text().notNull(),
    contador: integer().notNull().default(0),
    transportes: text().array(),
    aparelho: text().notNull(),
    criadoEm: criadoEm(),
    ultimoUso: timestamp({ withTimezone: true }),
  },
  (t) => [index('passkeys_usuario').on(t.usuarioId)]
)

/** Aparelhos que recebem notificação (Web Push) */
export const pushInscricoes = pgTable('push_inscricoes', {
  id: id(),
  empresaId: empresaId(),
  usuarioId: uuid().references(() => usuarios.id, { onDelete: 'cascade' }),
  endpoint: text().notNull().unique(),
  p256dh: text().notNull(),
  auth: text().notNull(),
  /** Recebe também os avisos da equipe (publicado, erro, pedido de ajuste) */
  equipe: boolean().notNull().default(false),
  criadoEm: criadoEm(),
})

// ── Mídias (arquivos no Cloudflare R2) ──────────────────────────────

export const midias = pgTable(
  'midias',
  {
    id: id(),
    empresaId: empresaId(),
    /** Caminho do arquivo no bucket */
    chave: text().notNull().unique(),
    tipo: text({ enum: ['foto', 'video'] }).notNull(),
    mime: text().notNull(),
    bytes: integer(),
    largura: integer(),
    altura: integer(),
    duracaoSegundos: integer(),
    /** Ainda subindo (pendente) ou já confirmado no bucket (pronta) */
    estado: text({ enum: ['pendente', 'pronta'] }).notNull().default('pendente'),
    /** De qual serviço e cliente é (fotos do trabalho) */
    servicoId: uuid().references(() => servicos.id, { onDelete: 'set null' }),
    clienteId: uuid().references(() => clientes.id, { onDelete: 'set null' }),
    momento: text({ enum: ['antes', 'depois'] }),
    criadoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
    criadoEm: criadoEm(),
  },
  (t) => [index('midias_empresa').on(t.empresaId, t.criadoEm), index('midias_servico').on(t.servicoId)]
)

// ── Clientes e agenda ───────────────────────────────────────────────

export const ORIGENS_CLIENTE = ['indicacao', 'instagram', 'google', 'site', 'whatsapp', 'outro'] as const

export const clientes = pgTable(
  'clientes',
  {
    id: id(),
    empresaId: empresaId(),
    nome: text().notNull(),
    /** Nome sem acentos e em minúsculas, para a busca */
    nomeBusca: text().notNull(),
    /** Só os dígitos, com DDI (ex.: 5548999998888) */
    telefone: text(),
    email: text(),
    aniversarioDia: integer(),
    aniversarioMes: integer(),
    /** Opcional: muita gente não diz o ano */
    anoNascimento: integer(),
    /** Recebe a mensagem de Dia das Mães */
    ehMae: boolean().notNull().default(false),
    endereco: text(),
    bairro: text(),
    cidade: text(),
    /** De onde veio: indicação, Instagram, Google... */
    origem: text({ enum: ORIGENS_CLIENTE }),
    /** Detalhe da origem (ex.: indicada pela Carla) */
    origemDetalhe: text(),
    instagram: text(),
    /** Autorizou o uso de fotos da casa no Instagram e no site */
    autorizaImagem: boolean().notNull().default(false),
    /** Autorizou ser marcada nos posts */
    autorizaMarcacao: boolean().notNull().default(false),
    observacoes: text(),
    criadoEm: criadoEm(),
    atualizadoEm: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index('clientes_busca').on(t.empresaId, t.nomeBusca), index('clientes_telefone').on(t.empresaId, t.telefone)]
)

/** Tipos de serviço (mudança, closet...). Editáveis; servem para agenda, margem e periodicidade. */
export const tiposServico = pgTable('tipos_servico', {
  id: id(),
  empresaId: empresaId(),
  nome: text().notNull(),
  ordem: integer().notNull().default(0),
  ativo: boolean().notNull().default(true),
  /** Depois de quantos dias costuma valer a pena oferecer de novo (manutenção) */
  retornoDias: integer(),
  criadoEm: criadoEm(),
})

export const STATUS_SERVICO = ['marcado', 'finalizado', 'cancelado'] as const

/** Agenda: cada serviço marcado com uma cliente */
export const servicos = pgTable(
  'servicos',
  {
    id: id(),
    empresaId: empresaId(),
    clienteId: uuid()
      .notNull()
      .references(() => clientes.id, { onDelete: 'cascade' }),
    tipoId: uuid().references(() => tiposServico.id, { onDelete: 'set null' }),
    inicio: timestamp({ withTimezone: true }).notNull(),
    /** Fim previsto (serviços de vários dias, como mudança) */
    fim: timestamp({ withTimezone: true }),
    /** Endereço do serviço (na mudança, pode ser a casa nova) */
    endereco: text(),
    status: text({ enum: STATUS_SERVICO }).notNull().default('marcado'),
    /** Valor combinado, em centavos */
    valorCentavos: integer(),
    /** Quem vai junto (nomes das assistentes) */
    assistentes: text(),
    observacoes: text(),
    finalizadoEm: timestamp({ withTimezone: true }),
    canceladoEm: timestamp({ withTimezone: true }),
    /** Quando a cliente pagou (vazio = a receber) */
    recebidoEm: timestamp({ withTimezone: true }),
    formaPagamento: text({ enum: ['pix', 'dinheiro', 'cartao', 'transferencia', 'outro'] }),
    criadoEm: criadoEm(),
    atualizadoEm: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index('servicos_agenda').on(t.empresaId, t.inicio), index('servicos_cliente').on(t.clienteId)]
)

// ── Instagram ───────────────────────────────────────────────────────

export const POST_STATUS = ['rascunho', 'aguardando', 'ajuste', 'aprovado', 'publicando', 'publicado', 'erro'] as const
export const POST_FORMATOS = ['reel', 'carrossel', 'foto', 'story'] as const

export const posts = pgTable(
  'posts',
  {
    id: id(),
    empresaId: empresaId(),
    status: text({ enum: POST_STATUS }).notNull().default('rascunho'),
    formato: text({ enum: POST_FORMATOS }).notNull(),
    /** Sem data: sai assim que aprovado */
    agendadoPara: timestamp({ withTimezone: true }),
    legenda: text().notNull().default(''),
    /** Perfis marcados, sem o @ */
    marcacoes: text().array().notNull().default(sql`'{}'::text[]`),
    collab: boolean().notNull().default(false),
    /** Por que este post (explicação da equipe para a Isa) */
    motivo: text(),
    /** Pedido de ajuste da Isa */
    feedback: text(),
    capaMidiaId: uuid().references(() => midias.id, { onDelete: 'set null' }),

    aprovadoEm: timestamp({ withTimezone: true }),
    publicadoEm: timestamp({ withTimezone: true }),
    permalink: text(),
    instagramMediaId: text(),
    erro: text(),

    // Controle interno do publicador
    enviadoEm: timestamp({ withTimezone: true }),
    containerId: text(),
    itensCarrossel: text().array(),
    notificadoEm: timestamp({ withTimezone: true }),
    lembradoEm: timestamp({ withTimezone: true }),
    ajusteNotificadoEm: timestamp({ withTimezone: true }),

    /** Sobe a cada mudança: impede que duas chamadas publiquem o mesmo post */
    versao: integer().notNull().default(0),
    criadoEm: criadoEm(),
    atualizadoEm: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index('posts_fila').on(t.empresaId, t.status, t.agendadoPara)]
)

/** Fotos e vídeos de cada post, na ordem em que aparecem */
export const postMidias = pgTable(
  'post_midias',
  {
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    midiaId: uuid()
      .notNull()
      .references(() => midias.id, { onDelete: 'restrict' }),
    ordem: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.ordem] })]
)

// ── Métricas do site (contador anônimo, sem cookies) ────────────────

export const metricasDia = pgTable(
  'metricas_dia',
  {
    empresaId: empresaId(),
    dia: date().notNull(),
    visitas: integer().notNull().default(0),
    cliques: integer().notNull().default(0),
    visitasPorOrigem: jsonb().$type<Record<string, number>>().notNull().default({}),
    cliquesPorOrigem: jsonb().$type<Record<string, number>>().notNull().default({}),
    cliquesPorLocal: jsonb().$type<Record<string, number>>().notNull().default({}),
  },
  (t) => [primaryKey({ columns: [t.empresaId, t.dia] })]
)

// ── Financeiro ──────────────────────────────────────────────────────

/** Categorias de gasto (deslocamento, assistente, etiquetas...). Editáveis, como os tipos de serviço. */
export const categoriasGasto = pgTable('categorias_gasto', {
  id: id(),
  empresaId: empresaId(),
  nome: text().notNull(),
  ordem: integer().notNull().default(0),
  ativo: boolean().notNull().default(true),
  criadoEm: criadoEm(),
})

/** Gastos: ligados a um serviço (assistente da mudança da Carla) ou soltos (compra de etiquetas) */
export const gastos = pgTable(
  'gastos',
  {
    id: id(),
    empresaId: empresaId(),
    servicoId: uuid().references(() => servicos.id, { onDelete: 'set null' }),
    categoriaId: uuid().references(() => categoriasGasto.id, { onDelete: 'set null' }),
    /** Em centavos */
    valorCentavos: integer().notNull(),
    /** Dia do gasto (AAAA-MM-DD, horário de Brasília) */
    dia: date().notNull(),
    descricao: text(),
    /** Foto do comprovante (opcional) */
    comprovanteMidiaId: uuid().references(() => midias.id, { onDelete: 'set null' }),
    criadoPor: uuid().references(() => usuarios.id, { onDelete: 'set null' }),
    criadoEm: criadoEm(),
  },
  (t) => [index('gastos_mes').on(t.empresaId, t.dia), index('gastos_servico').on(t.servicoId)]
)

// ── Orçamentos ──────────────────────────────────────────────────────

/** Ajustes do orçamento e da calculadora de preço (um por empresa) */
export const ajustesOrcamento = pgTable('ajustes_orcamento', {
  empresaId: uuid()
    .primaryKey()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  /** Quanto vale a hora de serviço (referência para o preço sugerido) */
  horaBaseCentavos: integer().notNull().default(10000),
  /** Quanto ela paga por dia a cada assistente (custo, para calcular a sobra) */
  diariaAssistenteCentavos: integer(),
  /** Custo por km rodado, ida e volta somadas */
  kmCarroCentavos: integer().notNull().default(100),
  kmUberCentavos: integer().notNull().default(250),
  /** De onde ela sai (CEP e coordenadas, para calcular a distância) */
  cepSaida: text(),
  latSaida: text(),
  lonSaida: text(),
  /** Padrões do PDF */
  sinalPct: integer().notNull().default(50),
  formasPagamento: text().notNull().default('À vista, cartão ou Pix'),
  textoConsignado: text(),
  assinatura: text().notNull().default('At.te, Isa Paglioni'),
  atualizadoEm: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

/** Modelo de orçamento de cada tipo de serviço (texto base que ela ajusta em cada orçamento) */
export const modelosOrcamento = pgTable('modelos_orcamento', {
  id: id(),
  empresaId: empresaId(),
  tipoId: uuid()
    .notNull()
    .unique()
    .references(() => tiposServico.id, { onDelete: 'cascade' }),
  titulo: text().notNull(),
  /** Uma etapa por linha */
  etapas: text().notNull().default(''),
  /** Ex.: "2 dias de trabalho com uma equipe de 2 personal organizers" */
  escopo: text().notNull().default(''),
  observacoes: text(),
  /** Sugestão inicial da calculadora */
  dias: integer().notNull().default(1),
  horasPorDia: integer().notNull().default(8),
  pessoas: integer().notNull().default(2),
  atualizadoEm: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

export const STATUS_ORCAMENTO = ['rascunho', 'enviado', 'virou_servico', 'nao_fechou'] as const

export const orcamentos = pgTable(
  'orcamentos',
  {
    id: id(),
    empresaId: empresaId(),
    /** Número sequencial no ano: 2026-001, 2026-002... */
    ano: integer().notNull(),
    numero: integer().notNull(),
    clienteId: uuid()
      .notNull()
      .references(() => clientes.id, { onDelete: 'cascade' }),
    tipoId: uuid().references(() => tiposServico.id, { onDelete: 'set null' }),
    titulo: text().notNull(),
    etapas: text().notNull().default(''),
    escopo: text().notNull().default(''),
    observacoes: text(),
    valorCentavos: integer().notNull(),
    sinalPct: integer().notNull(),
    formasPagamento: text().notNull(),
    textoConsignado: text(),
    /** Conta da calculadora (só para ela; nunca vai para o PDF) */
    calculo: jsonb().$type<Record<string, unknown>>(),
    status: text({ enum: STATUS_ORCAMENTO }).notNull().default('rascunho'),
    servicoId: uuid().references(() => servicos.id, { onDelete: 'set null' }),
    enviadoEm: timestamp({ withTimezone: true }),
    criadoEm: criadoEm(),
    atualizadoEm: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex('orcamentos_numero').on(t.empresaId, t.ano, t.numero), index('orcamentos_cliente').on(t.clienteId)]
)

// ── Fase 3: relacionamento ──────────────────────────────────────────

/** Mensagens que o painel prepara e a Isa manda pelo WhatsApp (nada sai sozinho) */
export const CHAVES_MENSAGEM = [
  'aniversario',
  'natal',
  'ano_novo',
  'dia_maes',
  'dia_mulher',
  'pos_avaliacao',
  'pos_casa_nova',
  'reativar',
] as const
export type ChaveMensagem = (typeof CHAVES_MENSAGEM)[number]

/** Texto de cada mensagem, editável no painel. {nome} vira o primeiro nome da cliente. */
export const modelosMensagem = pgTable(
  'modelos_mensagem',
  {
    id: id(),
    empresaId: empresaId(),
    chave: text({ enum: CHAVES_MENSAGEM }).notNull(),
    texto: text().notNull(),
    ativo: boolean().notNull().default(true),
    /** Pós-serviço: quantos dias depois de finalizar */
    diasDepois: integer(),
    atualizadoEm: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex('modelos_mensagem_chave').on(t.empresaId, t.chave)]
)

/** Ajustes do relacionamento (um por empresa) */
export const ajustesMensagens = pgTable('ajustes_mensagens', {
  empresaId: uuid()
    .primaryKey()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  /** Link para a cliente avaliar no Google (vai no lugar de {link_avaliacao}) */
  linkAvaliacao: text(),
  /** Último dia em que o aviso "mensagens para mandar" foi enviado */
  avisadoEm: date(),
})

/** O que já foi mandado (ou pulado), para não aparecer de novo */
export const contatos = pgTable(
  'contatos',
  {
    id: id(),
    empresaId: empresaId(),
    clienteId: uuid()
      .notNull()
      .references(() => clientes.id, { onDelete: 'cascade' }),
    chave: text({ enum: CHAVES_MENSAGEM }).notNull(),
    /** Qual ocasião: o ano (datas), o serviço (pós-serviço) ou a data de retorno (reativar) */
    referencia: text().notNull(),
    resultado: text({ enum: ['enviado', 'pulado'] }).notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex('contatos_ocasiao').on(t.empresaId, t.clienteId, t.chave, t.referencia), index('contatos_cliente').on(t.clienteId)]
)

// ── Métricas do Instagram e do Google (Fase 4) ──────────────────────
// A Meta e o Google só mostram algumas semanas para trás: a coleta diária
// guarda aqui, e o histórico fica para sempre.

/** Números da conta do Instagram em cada dia (dia no horário de Brasília) */
export const instagramDia = pgTable(
  'instagram_dia',
  {
    empresaId: empresaId(),
    dia: date().notNull(),
    /** Total de seguidores no momento da coleta (só existe nos dias coletados ao vivo) */
    seguidores: integer(),
    novosSeguidores: integer(),
    alcance: integer(),
    visualizacoes: integer(),
    visitasPerfil: integer(),
    cliquesSite: integer(),
    interacoes: integer(),
    /** Cidades dos seguidores (retrato do dia; a Meta só dá o total atual) */
    cidades: jsonb().$type<Record<string, number>>(),
    coletadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.empresaId, t.dia] })]
)

/** Cada post do Instagram com os números mais recentes */
export const instagramPosts = pgTable(
  'instagram_posts',
  {
    /** ID da mídia no Instagram */
    id: text().primaryKey(),
    empresaId: empresaId(),
    /** reel, carrossel, foto */
    formato: text({ enum: ['reel', 'carrossel', 'foto'] }).notNull(),
    publicadoEm: timestamp({ withTimezone: true }).notNull(),
    legenda: text().notNull().default(''),
    link: text(),
    miniatura: text(),
    alcance: integer(),
    visualizacoes: integer(),
    curtidas: integer(),
    comentarios: integer(),
    salvos: integer(),
    compartilhamentos: integer(),
    interacoes: integer(),
    atualizadoEm: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('instagram_posts_data').on(t.empresaId, t.publicadoEm)]
)

/** Buscas no Google (Search Console) por dia */
export const googleDia = pgTable(
  'google_dia',
  {
    empresaId: empresaId(),
    dia: date().notNull(),
    cliques: integer().notNull().default(0),
    impressoes: integer().notNull().default(0),
    /** Posição média ponderada pelas impressões */
    posicao: real(),
    /** As buscas e páginas do dia: { termo: [cliques, impressões] } */
    buscas: jsonb().$type<Record<string, [number, number]>>().notNull().default({}),
    paginas: jsonb().$type<Record<string, [number, number]>>().notNull().default({}),
  },
  (t) => [primaryKey({ columns: [t.empresaId, t.dia] })]
)
