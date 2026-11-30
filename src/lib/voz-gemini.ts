// Entende uma frase falada pela Isa e devolve ações (marcar, remarcar...).
// O Gemini recebe só a frase, a data de hoje e os nomes dos tipos de serviço.
// Ele NÃO recebe a lista de clientes: quem acha a cliente certa é o painel.

export const ACOES = [
  'marcar_servico',
  'remarcar_servico',
  'cancelar_servico',
  'finalizar_servico',
  'consultar_agenda',
  'atualizar_cliente',
  'lancar_gasto',
  'nao_entendi',
] as const

export type AcaoVoz = {
  acao: (typeof ACOES)[number]
  cliente?: string
  tipo_servico?: string
  /** AAAA-MM-DD */
  data?: string
  /** HH:mm */
  hora?: string
  data_fim?: string
  hora_fim?: string
  /** Para remarcar: data em que o serviço está hoje (se ela disser) */
  data_atual?: string
  endereco?: string
  valor?: number
  assistentes?: string
  observacoes?: string
  aniversario_dia?: number
  aniversario_mes?: number
  aniversario_ano?: number
  eh_mae?: boolean
  telefone?: string
  bairro?: string
  /** Gasto (fase 2) */
  descricao_gasto?: string
  /** Nome da categoria de gasto (da lista enviada) */
  categoria_gasto?: string
}

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

/** Calendário dos próximos dias, para o modelo só consultar em vez de calcular datas */
function calendario(hoje: string, dias = 21) {
  const linhas: string[] = []
  for (let i = 0; i < dias; i++) {
    const d = new Date(`${hoje}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + i)
    const rotulo = i === 0 ? ' (hoje)' : i === 1 ? ' (amanhã)' : i === 2 ? ' (depois de amanhã)' : ''
    linhas.push(`${d.toISOString().slice(0, 10)} = ${DIAS[d.getUTCDay()]}${rotulo}`)
  }
  return linhas.join('\n')
}

export function instrucoes(hoje: string, tipos: string[], categorias: string[] = []) {
  return `Você é o assistente do painel da Isa, personal organizer em Palhoça (SC). Ela fala uma frase curta no celular e você transforma em ações.
Ano atual: ${hoje.slice(0, 4)}. Calendário (use SEMPRE estas datas, não calcule):
${calendario(hoje)}

Tipos de serviço cadastrados: ${tipos.join('; ')}.
Categorias de gasto: ${categorias.join('; ') || 'Outros'}.

Regras:
- Responda só com o JSON pedido. Uma frase pode ter várias ações (ex.: "marca a Carla dia 12 e cancela a Ana de sexta" = 2 ações, cada uma com a própria data).
- Datas em AAAA-MM-DD, tiradas do calendário acima, sempre a mais próxima de hoje para frente: "quinta" = a próxima quinta da lista; "dia 12" = o próximo dia 12; "segunda que vem" / "semana que vem segunda" = a segunda da próxima semana.
- Se ela falar o dia do mês E o dia da semana ("dia 12, quinta"), use o dia do mês.
- Não preencha campo que ela não disse: deixe de fora (nada de 0 ou texto vazio).
- Horas em HH:mm, 24h. "8 da manhã" = 08:00; "2 da tarde" = 14:00; "meio-dia" = 12:00; "às 8" sem período = 08:00.
- cliente: o nome como ela falou, sem inventar sobrenome.
- tipo_servico: escolha o mais parecido da lista de tipos; se ela não disse, deixe vazio. "mudança" = Mudança; "closet" = Closet; "cozinha" ou "despensa" = Cozinha e despensa; "quarto de bebê", "enxoval" = Organização baby.
- valor: número em reais (ex.: "mil e oitocentos" = 1800, "1.800" = 1800).
- assistentes: nomes de quem vai junto ("vai a Ju de assistente" = "Ju").
- endereco: rua ou bairro ou condomínio do serviço, se ela disser ("lá no Pagani" = "Pagani").
- marcar_servico: marcar um serviço novo na agenda.
- remarcar_servico: mudar data ou hora de um serviço que já existe ("passa a Carla pra sexta às 14h"); data/hora = a nova; data_atual = a de antes, se ela disser.
- cancelar_servico / finalizar_servico: "cancela a Ana de sexta", "terminei a mudança da Carla" (data = dia do serviço, se ela disser).
- consultar_agenda: perguntas sobre a agenda ("o que eu tenho amanhã?", "como está minha semana?"); data = primeiro dia, data_fim = último dia do período.
- atualizar_cliente: dados de uma cliente ("a Carla faz aniversário dia 3 de maio e é mãe", "o telefone da Ana é 48 99999-0000"). Aniversário vai em aniversario_dia e aniversario_mes (NUNCA em data).
- lancar_gasto: gastos ("gastei 40 de estacionamento"); preencha valor, descricao_gasto, categoria_gasto (a mais parecida da lista: estacionamento, gasolina, uber, pedágio = Deslocamento; diária ou pagamento de ajudante = Assistente; etiqueta = Etiquetas; propé = Propés; caixa, cesto, organizador = Materiais; senão Outros), data (se ela disser o dia) e cliente (se disser de qual serviço).
- nao_entendi: quando a frase não for nenhuma dessas coisas.

Formato da resposta: {"acoes": [ {"acao": "...", ...campos} ]}. Campos possíveis: cliente, tipo_servico, data, hora, data_fim, hora_fim, data_atual, endereco, valor (número em reais), assistentes, observacoes, aniversario_dia, aniversario_mes, aniversario_ano, eh_mae (true/false), telefone, bairro, descricao_gasto, categoria_gasto.
Hora NUNCA vai em valor: "às 9" é hora "09:00".

Exemplos (supondo que o calendário diga 2026-12-03 = quinta-feira e 2026-12-07 = segunda-feira da semana seguinte):
"marca a mudança da Carla quinta às 8, lá no Pagani, a Ju vai junto, 1.800" → {"acao":"marcar_servico","cliente":"Carla","tipo_servico":"Mudança","data":"2026-12-03","hora":"08:00","endereco":"Pagani","assistentes":"Ju","valor":1800}
"marca o closet da Ana segunda que vem às 9" → {"acao":"marcar_servico","cliente":"Ana","tipo_servico":"Closet","data":"2026-12-07","hora":"09:00"}
"a Bia faz aniversário 3 de maio" → {"acao":"atualizar_cliente","cliente":"Bia","aniversario_dia":3,"aniversario_mes":5}`
}

/** Tira o que veio vazio ou zerado (o modelo às vezes manda "" ou 0 no lugar de nada) */
function limpar(a: AcaoVoz): AcaoVoz {
  const limpo: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(a)) {
    if (v === '' || v === null || v === undefined) continue
    if (typeof v === 'number' && v === 0) continue
    limpo[k] = typeof v === 'string' ? v.trim() : v
  }
  return limpo as AcaoVoz
}

/** Formato da resposta, no padrão de "structured output" do Gemini */
export const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    acoes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          acao: { type: 'STRING', enum: [...ACOES] },
          cliente: { type: 'STRING' },
          tipo_servico: { type: 'STRING' },
          data: { type: 'STRING' },
          hora: { type: 'STRING' },
          data_fim: { type: 'STRING' },
          hora_fim: { type: 'STRING' },
          data_atual: { type: 'STRING' },
          endereco: { type: 'STRING' },
          valor: { type: 'NUMBER' },
          assistentes: { type: 'STRING' },
          observacoes: { type: 'STRING' },
          aniversario_dia: { type: 'INTEGER' },
          aniversario_mes: { type: 'INTEGER' },
          aniversario_ano: { type: 'INTEGER' },
          eh_mae: { type: 'BOOLEAN' },
          telefone: { type: 'STRING' },
          bairro: { type: 'STRING' },
          descricao_gasto: { type: 'STRING' },
          categoria_gasto: { type: 'STRING' },
        },
        required: ['acao'],
      },
    },
  },
  required: ['acoes'],
}

// "lite" responde em cerca de 1 s; o reserva entra se o primeiro estiver fora do ar ou lotado
export const MODELOS_PADRAO = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest']

/** Tenta os modelos em ordem. Lança erro com mensagem amigável se todos falharem. */
export async function entenderFrase(
  frase: string,
  hoje: string,
  tipos: string[],
  chave: string,
  modelos = MODELOS_PADRAO,
  categorias: string[] = []
) {
  let ultimoErro: Error = new Error('O assistente não respondeu.')
  for (const modelo of modelos) {
    try {
      return await chamar(modelo, frase, hoje, tipos, chave, categorias)
    } catch (err) {
      ultimoErro = err as Error
      if ((err as Error).message.startsWith('Muitos pedidos')) break
    }
  }
  throw ultimoErro
}

async function chamar(modelo: string, frase: string, hoje: string, tipos: string[], chave: string, categorias: string[]) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instrucoes(hoje, tipos, categorias) }] },
      contents: [{ role: 'user', parts: [{ text: frase }] }],
      // Sem esquema rígido: nos testes, os modelos "lite" preenchiam melhor só com as instruções e exemplos
      generationConfig: {
        responseMimeType: 'application/json',
        ...(process.env.VOZ_COM_ESQUEMA === '1' ? { responseSchema: ESQUEMA } : {}),
        temperature: 0,
      },
    }),
  })
  const json = await res.json()
  if (!res.ok) {
    if (res.status === 429) throw new Error('Muitos pedidos seguidos. Espere um minutinho e tente de novo.')
    throw new Error(`O assistente não respondeu (${res.status}).`)
  }
  const texto = json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  const dados = JSON.parse(texto) as { acoes?: AcaoVoz[] }
  return (dados.acoes ?? []).filter((a) => (ACOES as readonly string[]).includes(a.acao)).map(limpar)
}
