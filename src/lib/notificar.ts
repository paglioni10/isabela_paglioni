// Notificações no celular (Web Push) para quem ativou no app "Painel da Isa".
// As inscrições ficam na tabela push_inscricoes.
import 'server-only'
import webpush from 'web-push'
import { and, eq, inArray } from 'drizzle-orm'
import { db, schema } from '../db'

export type Aviso = { title: string; body: string; url?: string; tag?: string }

let configurado = false
function configurar() {
  // trim: valor colado no painel da Vercel com espaço ou quebra de linha no fim
  const publica = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim()
  const privada = process.env.VAPID_PRIVATE_KEY?.trim()
  if (!publica || !privada) throw new Error('chaves VAPID não configuradas')
  if (!configurado) {
    webpush.setVapidDetails('https://www.isapaglioni.com.br', publica, privada)
    configurado = true
  }
}

/**
 * Horário de silêncio: nada à noite (21h às 8h) nem no domingo, no horário de Brasília.
 * Quem chama não marca o aviso como enviado, então ele sai sozinho na primeira
 * chamada do publicador depois das 8h.
 */
export function horarioDeSilencio(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(agora)
  const dia = partes.find((p) => p.type === 'weekday')?.value
  const hora = Number(partes.find((p) => p.type === 'hour')?.value)
  return dia === 'Sun' || hora < 8 || hora >= 21
}

export type Resultado = { enviados: number; adiado?: boolean; erro?: string }

/**
 * Envia para os aparelhos da empresa.
 * - para 'todos': avisos da Isa (posts para aprovar). Respeitam o horário de silêncio.
 * - para 'equipe': só aparelhos que marcaram "avisos da equipe" (publicado, erro, ajuste). Saem na hora.
 * Nunca lança erro: notificação falhar não pode travar a publicação.
 */
export async function notificar(empresaId: string, aviso: Aviso, para: 'todos' | 'equipe' = 'todos'): Promise<Resultado> {
  if (para === 'todos' && horarioDeSilencio()) return { enviados: 0, adiado: true }
  try {
    configurar()
    const filtro = [eq(schema.pushInscricoes.empresaId, empresaId)]
    if (para === 'equipe') filtro.push(eq(schema.pushInscricoes.equipe, true))
    const inscricoes = await db.select().from(schema.pushInscricoes).where(and(...filtro))

    const corpo = JSON.stringify({ url: '/painel/instagram', ...aviso })
    let enviados = 0
    const falhas: string[] = []
    const mortas: string[] = []
    await Promise.all(
      inscricoes.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, corpo, {
            TTL: 60 * 60 * 24,
          })
          enviados++
        } catch (err) {
          // 404/410: o aparelho desinstalou o app ou desligou as notificações
          const status = (err as { statusCode?: number }).statusCode
          if (status === 404 || status === 410) mortas.push(s.id)
          else falhas.push(`${status ?? ''} ${err instanceof Error ? err.message : String(err)}`.trim())
        }
      })
    )
    if (mortas.length) await db.delete(schema.pushInscricoes).where(inArray(schema.pushInscricoes.id, mortas))
    if (enviados === 0 && falhas.length > 0) return { enviados, erro: falhas[0] }
    return { enviados }
  } catch (err) {
    const erro = err instanceof Error ? err.message : String(err)
    console.error('Notificação não enviada:', erro)
    return { enviados: 0, erro }
  }
}
