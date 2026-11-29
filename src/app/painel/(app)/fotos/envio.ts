// Envio de fotos e vídeos pelo celular.
// - Fotos: reduzidas no próprio celular (lado maior de 2048 px, JPG, cerca de 1 MB).
//   Redesenhar a foto também apaga os dados escondidos dela, como a localização (GPS).
// - Vídeos: enviados em partes; cada parte tenta de novo até 4 vezes se a internet falhar.

export type Progresso = (enviado: number, total: number) => void

const LADO_MAXIMO = 2048
const QUALIDADE = 0.85

async function postar<T>(url: string, corpo: unknown): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
  const dados = await res.json().catch(() => ({}))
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
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? ok(xhr.getResponseHeader('ETag')) : falha(new Error(`HTTP ${xhr.status}`)))
    xhr.onerror = () => falha(new Error('sem conexão'))
    xhr.send(corpo)
  })
}

/** Reduz a foto e devolve um JPG novo, sem os dados de localização */
export async function reduzirFoto(arquivo: File): Promise<{ blob: Blob; largura: number; altura: number }> {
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

function lerVideo(arquivo: File) {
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

export async function enviarFoto(arquivo: File, aoProgredir: Progresso) {
  const { blob, largura, altura } = await reduzirFoto(arquivo)
  const r = await postar<{ id: string; url: string }>('/api/midias/envio', { mime: 'image/jpeg', bytes: blob.size, largura, altura })
  for (let tentativa = 1; ; tentativa++) {
    try {
      await enviarComProgresso(r.url, blob, 'image/jpeg', (n) => aoProgredir(n, blob.size))
      break
    } catch (err) {
      if (tentativa >= 4) throw new Error('A internet falhou. Tente de novo quando o sinal melhorar.')
      await esperar(2000 * tentativa)
    }
  }
  await postar(`/api/midias/${r.id}/concluir`, {})
  return r.id
}

export async function enviarVideo(arquivo: File, aoProgredir: Progresso) {
  const mime = arquivo.type === 'video/quicktime' ? 'video/quicktime' : 'video/mp4'
  const meta = await lerVideo(arquivo)
  const r = await postar<{ id: string; envioId: string; tamanhoParte: number; partes: number }>('/api/midias/envio', {
    mime,
    bytes: arquivo.size,
    ...meta,
  })
  const feitas: { numero: number; etag: string }[] = []
  const enviadoPorParte = new Map<number, number>()
  const total = arquivo.size
  const atualizar = () => aoProgredir([...enviadoPorParte.values()].reduce((a, b) => a + b, 0), total)

  for (let numero = 1; numero <= r.partes; numero++) {
    const pedaco = arquivo.slice((numero - 1) * r.tamanhoParte, numero * r.tamanhoParte)
    for (let tentativa = 1; ; tentativa++) {
      try {
        const { url } = await postar<{ url: string }>(`/api/midias/${r.id}/parte`, { envioId: r.envioId, numero })
        const etag = await enviarComProgresso(url, pedaco, null, (n) => {
          enviadoPorParte.set(numero, n)
          atualizar()
        })
        if (!etag) throw new Error('Resposta do armazenamento sem confirmação')
        feitas.push({ numero, etag })
        break
      } catch {
        enviadoPorParte.set(numero, 0)
        atualizar()
        if (tentativa >= 4) throw new Error('A internet falhou no meio do vídeo. Tente de novo quando o sinal melhorar.')
        await esperar(3000 * tentativa)
      }
    }
  }
  await postar(`/api/midias/${r.id}/concluir`, { envioId: r.envioId, partes: feitas })
  return r.id
}
