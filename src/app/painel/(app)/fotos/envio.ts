// Envio de fotos e vídeos ao R2 (usado pela fila em fila.ts).
// - Fotos: reduzidas no próprio celular (lado maior de 2048 px, JPG, cerca de 1 MB).
//   Redesenhar a foto também apaga os dados escondidos dela, como a localização (GPS).
// - Vídeos: enviados em partes; cada parte tenta de novo algumas vezes antes de desistir.

export type Progresso = (enviado: number, total: number) => void
type Arquivo = {
  id: string
  mime: string
  arquivo: Blob
  largura?: number
  altura?: number
  duracao?: number
  servicoId?: string
  momento?: 'antes' | 'depois'
}

const LADO_MAXIMO = 2048
const QUALIDADE = 0.85

/** Falha de internet: o arquivo fica na fila e sobe depois */
export class ErroDeRede extends Error {}

async function postar<T>(url: string, corpo: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
  } catch {
    throw new ErroDeRede('sem conexão')
  }
  const dados = await res.json().catch(() => ({}))
  if (res.status >= 500) throw new ErroDeRede(dados.erro ?? `HTTP ${res.status}`)
  if (!res.ok) throw new Error(dados.erro ?? 'Algo deu errado. Tente de novo.')
  return dados as T
}

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

/** PUT com barra de progresso (o fetch não informa progresso de envio) */
function enviarComProgresso(url: string, corpo: Blob, tipo: string | null, aoProgredir: (n: number) => void) {
  return new Promise<string | null>((ok, falha) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', url)
    if (tipo) xhr.setRequestHeader('Content-Type', tipo)
    xhr.upload.onprogress = (e) => aoProgredir(e.loaded)
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? ok(xhr.getResponseHeader('ETag')) : falha(new ErroDeRede(`HTTP ${xhr.status}`)))
    xhr.onerror = () => falha(new ErroDeRede('sem conexão'))
    xhr.send(corpo)
  })
}

/** Tenta algumas vezes com espera crescente; se continuar sem rede, devolve o erro de rede */
async function comTentativas<T>(fazer: () => Promise<T>, vezes = 3) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await fazer()
    } catch (err) {
      if (!(err instanceof ErroDeRede) || tentativa >= vezes) throw err
      await esperar(2000 * tentativa)
    }
  }
}

/** Reduz a foto e devolve um JPG novo, sem os dados de localização */
export async function reduzirFoto(arquivo: Blob): Promise<{ blob: Blob; largura: number; altura: number }> {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height))
  const largura = Math.round(imagem.width * escala)
  const altura = Math.round(imagem.height * escala)
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  tela.getContext('2d')!.drawImage(imagem, 0, 0, largura, altura)
  imagem.close()
  const blob = await new Promise<Blob>((ok, falha) =>
    tela.toBlob((b) => (b ? ok(b) : falha(new Error('Não deu para preparar a foto'))), 'image/jpeg', QUALIDADE)
  )
  return { blob, largura, altura }
}

export function lerVideo(arquivo: Blob) {
  return new Promise<{ largura?: number; altura?: number; duracao?: number }>((ok) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(arquivo)
    const fim = (dados: { largura?: number; altura?: number; duracao?: number }) => {
      URL.revokeObjectURL(url)
      ok(dados)
    }
    video.preload = 'metadata'
    video.onloadedmetadata = () => fim({ largura: video.videoWidth, altura: video.videoHeight, duracao: video.duration })
    video.onerror = () => fim({})
    video.src = url
  })
}

/** Está no 4G/5G? (só o Chrome do Android informa; nos outros, devolve false) */
export function usandoDadosMoveis() {
  const conexao = (navigator as Navigator & { connection?: { type?: string } }).connection
  return conexao?.type === 'cellular'
}

type Inicio =
  | { id: string; modo: 'pronta' }
  | { id: string; modo: 'simples'; url: string }
  | { id: string; modo: 'partes'; envioId: string; tamanhoParte: number; partes: number }

const iniciar = (a: Arquivo) =>
  postar<Inicio>('/api/midias/envio', {
    id: a.id,
    mime: a.mime,
    bytes: a.arquivo.size,
    largura: a.largura,
    altura: a.altura,
    duracao: a.duracao,
    servicoId: a.servicoId,
    momento: a.momento,
  })

export async function enviarFoto(a: Arquivo, aoProgredir: Progresso) {
  const r = await comTentativas(() => iniciar(a))
  if (r.modo === 'pronta') return
  if (r.modo !== 'simples') throw new Error('Resposta inesperada do servidor')
  await comTentativas(() => enviarComProgresso(r.url, a.arquivo, 'image/jpeg', (n) => aoProgredir(n, a.arquivo.size)))
  await comTentativas(() => postar(`/api/midias/${a.id}/concluir`, {}))
}

export async function enviarVideo(a: Arquivo, aoProgredir: Progresso) {
  const r = await comTentativas(() => iniciar(a))
  if (r.modo === 'pronta') return
  if (r.modo !== 'partes') throw new Error('Resposta inesperada do servidor')
  const feitas: { numero: number; etag: string }[] = []
  const porParte = new Map<number, number>()
  const atualizar = () => aoProgredir([...porParte.values()].reduce((s, n) => s + n, 0), a.arquivo.size)

  for (let numero = 1; numero <= r.partes; numero++) {
    const pedaco = a.arquivo.slice((numero - 1) * r.tamanhoParte, numero * r.tamanhoParte)
    const etag = await comTentativas(async () => {
      const { url } = await postar<{ url: string }>(`/api/midias/${a.id}/parte`, { envioId: r.envioId, numero })
      porParte.set(numero, 0)
      return enviarComProgresso(url, pedaco, null, (n) => {
        porParte.set(numero, n)
        atualizar()
      })
    }, 4)
    if (!etag) throw new Error('O armazenamento não confirmou uma parte do vídeo')
    feitas.push({ numero, etag })
  }
  await comTentativas(() => postar(`/api/midias/${a.id}/concluir`, { envioId: r.envioId, partes: feitas }))
}
