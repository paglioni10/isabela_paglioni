// Leitor de arquivos de contatos (.vcf, vCard 2.1 e 3.0), como o que o app
// Contatos do Android exporta. Roda no celular: os contatos não saem do aparelho
// até a Isa escolher quais são clientes.

export type ContatoVcf = {
  nome: string
  telefones: string[]
  aniversarioDia: number | null
  aniversarioMes: number | null
  anoNascimento: number | null
  email: string | null
}

/** Decodifica "=C3=A1" (quoted-printable, usado pelo Android em nomes com acento) */
function decodificarQP(texto: string) {
  const bytes: number[] = []
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] === '=' && /^[0-9A-F]{2}$/i.test(texto.slice(i + 1, i + 3))) {
      bytes.push(parseInt(texto.slice(i + 1, i + 3), 16))
      i += 2
    } else bytes.push(texto.charCodeAt(i))
  }
  return new TextDecoder('utf-8').decode(new Uint8Array(bytes))
}

/** Junta linhas quebradas: no vCard, linha que começa com espaço continua a anterior; no QP, "=" no fim continua */
function desdobrar(conteudo: string) {
  const linhas: string[] = []
  for (const bruta of conteudo.split(/\r?\n/)) {
    const anterior = linhas.at(-1)
    if (anterior !== undefined && /^[ \t]/.test(bruta)) linhas[linhas.length - 1] = anterior + bruta.slice(1)
    else if (anterior !== undefined && /ENCODING=QUOTED-PRINTABLE/i.test(anterior) && anterior.endsWith('=')) linhas[linhas.length - 1] = anterior.slice(0, -1) + bruta
    else linhas.push(bruta)
  }
  return linhas
}

function valorDe(linha: string) {
  const i = linha.indexOf(':')
  if (i < 0) return { chave: '', parametros: '', valor: '' }
  const cabeca = linha.slice(0, i)
  let valor = linha.slice(i + 1)
  const [chave, ...resto] = cabeca.split(';')
  const parametros = resto.join(';')
  if (/ENCODING=QUOTED-PRINTABLE/i.test(parametros)) valor = decodificarQP(valor)
  valor = valor.replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/gi, ' ').trim()
  return { chave: chave.replace(/^item\d+\./i, '').toUpperCase(), parametros: parametros.toUpperCase(), valor }
}

function aniversario(valor: string) {
  // 1985-05-03, 19850503, --05-03 (sem ano), --0503
  const m = valor.match(/^(\d{4}|--)-?(\d{2})-?(\d{2})/)
  if (!m) return { dia: null, mes: null, ano: null }
  const mes = Number(m[2])
  const dia = Number(m[3])
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return { dia: null, mes: null, ano: null }
  const ano = m[1] === '--' ? null : Number(m[1])
  // Android usa 1604 quando o ano não foi informado
  return { dia, mes, ano: ano && ano > 1900 ? ano : null }
}

export function lerVcf(conteudo: string): ContatoVcf[] {
  const contatos: ContatoVcf[] = []
  let atual: ContatoVcf | null = null
  let nomeEstruturado = ''

  for (const linha of desdobrar(conteudo)) {
    const { chave, parametros, valor } = valorDe(linha)
    if (chave === 'BEGIN' && valor.toUpperCase() === 'VCARD') {
      atual = { nome: '', telefones: [], aniversarioDia: null, aniversarioMes: null, anoNascimento: null, email: null }
      nomeEstruturado = ''
    } else if (!atual) continue
    else if (chave === 'FN') atual.nome = valor
    else if (chave === 'N') {
      // Sobrenome;Nome;Do meio;Prefixo;Sufixo
      const [sobrenome, nome, meio] = valor.split(';')
      nomeEstruturado = [nome, meio, sobrenome].filter(Boolean).join(' ')
    } else if (chave === 'TEL' && valor) {
      // Celular primeiro
      if (/CELL/.test(parametros)) atual.telefones.unshift(valor)
      else atual.telefones.push(valor)
    } else if (chave === 'BDAY') {
      const a = aniversario(valor)
      atual.aniversarioDia = a.dia
      atual.aniversarioMes = a.mes
      atual.anoNascimento = a.ano
    } else if (chave === 'EMAIL' && !atual.email) atual.email = valor
    else if (chave === 'END' && valor.toUpperCase() === 'VCARD') {
      if (!atual.nome) atual.nome = nomeEstruturado
      atual.nome = atual.nome.replace(/\s+/g, ' ').trim()
      if (atual.nome || atual.telefones.length) contatos.push(atual)
      atual = null
    }
  }
  return contatos
}
