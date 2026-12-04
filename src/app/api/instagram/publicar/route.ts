// Publicador automático: chamado a cada 15 min pelo cron-job.org.
// 0. Avisa no celular sobre posts para aprovar, lembretes e pedidos de ajuste.
// 1. Confere posts que já foram enviados e estavam sendo processados (vídeos).
// 2. Envia os posts aprovados cujo horário chegou.
// Também manda, uma vez por dia depois das 8h, o aviso das mensagens para clientes.
// Nada é publicado sem status "aprovado", que só a Isa marca no painel.

import { NextResponse } from 'next/server'
import { and, asc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import {
  containerStatus,
  createCarouselItems,
  createContainer,
  finishCarousel,
  publishContainer,
  type PostMedia,
} from '../../../../lib/instagram'
import { notificar, type Aviso } from '../../../../lib/notificar'
import { linkDeLeitura } from '../../../../lib/r2'
import { nomeDoFormato, quando } from '../../../../lib/posts'
import { mensagensParaHoje } from '../../../../lib/relacionamento'
import { hojeSP } from '../../../../lib/datas'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const { posts, postMidias, midias } = schema
type Post = typeof posts.$inferSelect

// Vídeo que não termina de processar em 1 hora vira erro
const LIMITE_PROCESSAMENTO_MS = 60 * 60 * 1000
// Post parado em "Para aprovar" ganha um lembrete por dia
const LEMBRETE_MS = 24 * 60 * 60 * 1000
// A Meta busca o arquivo pelo link; 2 horas cobre vídeos que demoram a processar
const VALIDADE_LINK_S = 2 * 60 * 60

const descrever = (p: Pick<Post, 'formato' | 'agendadoPara' | 'legenda'>) => {
  const linha = p.legenda.split('\n')[0]?.slice(0, 80)
  return `${nomeDoFormato(p.formato)} · ${p.agendadoPara ? quando(p.agendadoPara) : 'sem data'}${linha ? `\n${linha}` : ''}`
}

const atualizar = (id: string, valores: Partial<typeof posts.$inferInsert>) =>
  db
    .update(posts)
    .set({ ...valores, versao: sql`${posts.versao} + 1` })
    .where(eq(posts.id, id))

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || request.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  }

  const report: { id: string; result: string }[] = []
  const falhar = async (p: Post, err: unknown) => {
    const mensagem = err instanceof Error ? err.message : String(err)
    await atualizar(p.id, { status: 'erro', erro: mensagem })
    report.push({ id: p.id, result: `erro: ${mensagem}` })
    await notificar(p.empresaId, { title: 'Erro ao publicar', body: mensagem.slice(0, 140), tag: `erro-${p.id}`, url: `/painel/instagram/${p.id}` }, 'equipe')
  }
  const concluir = async (p: Post, containerId: string) => {
    const { mediaId, permalink } = await publishContainer(containerId)
    await atualizar(p.id, { status: 'publicado', publicadoEm: new Date(), instagramMediaId: mediaId, permalink: permalink ?? null, erro: null })
    report.push({ id: p.id, result: `publicado ${permalink ?? mediaId}` })
    await notificar(p.empresaId, { title: 'Post publicado ✓', body: 'Já está no Instagram.', url: permalink, tag: `ok-${p.id}` }, 'equipe')
  }

  // 0. Avisos. Tudo protegido: um erro aqui nunca pode impedir a publicação logo abaixo.
  try {
    const aguardando = await db.select().from(posts).where(eq(posts.status, 'aguardando')).orderBy(asc(posts.agendadoPara))
    const porEmpresa = Map.groupBy(aguardando, (p) => p.empresaId)

    for (const [empresaId, lista] of porEmpresa) {
      const novos = lista.filter((p) => !p.notificadoEm)
      const parados = lista.filter((p) => {
        const ultimo = p.lembradoEm ?? p.notificadoEm
        return p.notificadoEm && ultimo && Date.now() - ultimo.getTime() > LEMBRETE_MS
      })
      const avisar = async (lote: Post[], campo: 'notificadoEm' | 'lembradoEm', rotulo: string, aviso: Aviso) => {
        const r = await notificar(empresaId, aviso)
        if (r.adiado) return report.push({ id: rotulo, result: 'adiado: horário de silêncio' })
        // Falhou: não marca como avisado, tenta de novo na próxima chamada
        if (r.erro) return report.push({ id: rotulo, result: `notificação não enviada: ${r.erro}` })
        await db
          .update(posts)
          .set({ [campo]: new Date() })
          .where(inArray(posts.id, lote.map((p) => p.id)))
        report.push({ id: rotulo, result: `${lote.length} post(s), ${r.enviados} aparelho(s) avisado(s)` })
      }
      if (novos.length > 0)
        await avisar(
          novos,
          'notificadoEm',
          'notificacoes',
          novos.length === 1
            ? { title: 'Novo post para aprovar', body: descrever(novos[0]), tag: 'aprovar' }
            : { title: `${novos.length} posts novos para aprovar`, body: novos.map((p) => descrever(p).split('\n')[0]).join('\n'), tag: 'aprovar' }
        )
      if (parados.length > 0)
        await avisar(parados, 'lembradoEm', 'lembrete', {
          title: 'Lembrete do Painel',
          body: parados.length === 1 ? `1 post esperando sua aprovação\n${descrever(parados[0])}` : `${parados.length} posts esperando sua aprovação`,
          tag: 'aprovar',
        })
    }

    // Pedidos de ajuste da Isa: avisa a equipe, uma vez por pedido
    const ajustes = await db
      .select()
      .from(posts)
      .where(and(eq(posts.status, 'ajuste'), isNull(posts.ajusteNotificadoEm)))
    for (const p of ajustes) {
      const r = await notificar(
        p.empresaId,
        {
          title: 'Ajuste pedido',
          body: `${descrever(p).split('\n')[0]}\n"${(p.feedback ?? 'sem mensagem').slice(0, 140)}"`,
          url: `/painel/instagram/${p.id}`,
          tag: `ajuste-${p.id}`,
        },
        'equipe'
      )
      if (r.erro) {
        report.push({ id: p.id, result: `aviso de ajuste não enviado: ${r.erro}` })
        continue
      }
      await db.update(posts).set({ ajusteNotificadoEm: new Date() }).where(eq(posts.id, p.id))
      report.push({ id: p.id, result: `ajuste pedido, ${r.enviados} aparelho(s) avisado(s)` })
    }
  } catch (err) {
    report.push({ id: 'notificacoes', result: `erro: ${err instanceof Error ? err.message : String(err)}` })
  }

  // Aviso do dia: mensagens para mandar às clientes (aniversários, pós-serviço...).
  // Uma vez por dia; no horário de silêncio fica para depois. Nunca atrapalha a publicação.
  try {
    const hoje = hojeSP()
    const empresas = await db.select().from(schema.ajustesMensagens)
    for (const e of empresas) {
      if (e.avisadoEm === hoje) continue
      const lista = await mensagensParaHoje(e.empresaId)
      if (lista.length > 0) {
        const r = await notificar(e.empresaId, {
          title: lista.length === 1 ? '1 mensagem para mandar hoje' : `${lista.length} mensagens para mandar hoje`,
          body: [...new Set(lista.map((m) => m.nome.split(' ')[0]))].slice(0, 4).join(', ') + (lista.length > 4 ? '…' : ''),
          url: '/painel/mensagens',
          tag: 'mensagens',
        })
        if (r.adiado || r.erro) {
          report.push({ id: 'mensagens', result: r.adiado ? 'adiado: horário de silêncio' : `não enviado: ${r.erro}` })
          continue
        }
        report.push({ id: 'mensagens', result: `${lista.length} mensagem(ns), ${r.enviados} aparelho(s) avisado(s)` })
      }
      await db.update(schema.ajustesMensagens).set({ avisadoEm: hoje }).where(eq(schema.ajustesMensagens.empresaId, e.empresaId))
    }
  } catch (err) {
    report.push({ id: 'mensagens', result: `erro: ${err instanceof Error ? err.message : String(err)}` })
  }

  // 1. Posts em processamento (vídeos e carrosséis, que a Meta processa aos poucos)
  const processando = await db.select().from(posts).where(eq(posts.status, 'publicando'))
  // Confere uma vez e volta na próxima chamada: nunca fica esperando
  const conferir = async (p: Post, containerId: string) => {
    const { status_code, status } = await containerStatus(containerId)
    if (status_code === 'FINISHED') return concluir(p, containerId)
    if (status_code === 'ERROR' || status_code === 'EXPIRED') return falhar(p, new Error(`Mídia recusada pelo Instagram: ${status ?? status_code}`))
    report.push({ id: p.id, result: 'processando o vídeo' })
  }
  const pessoas = (p: Post) => ({ tags: p.marcacoes, collab: p.collab })

  for (const p of processando) {
    const expirou = p.enviadoEm && Date.now() - p.enviadoEm.getTime() > LIMITE_PROCESSAMENTO_MS
    try {
      if (p.containerId) {
        if (expirou) await falhar(p, new Error('O Instagram não terminou de processar o vídeo em 1 hora'))
        else await conferir(p, p.containerId)
      } else if (p.itensCarrossel?.length) {
        const r = await finishCarousel(p.itensCarrossel, p.legenda, pessoas(p))
        if (r === 'processando') {
          if (expirou) await falhar(p, new Error('O Instagram não terminou de processar os vídeos do carrossel em 1 hora'))
          else report.push({ id: p.id, result: 'processando os vídeos do carrossel' })
        } else {
          await db.update(posts).set({ containerId: r.containerId }).where(eq(posts.id, p.id))
          await conferir(p, r.containerId)
        }
      } else if (expirou) {
        // O envio caiu no meio (nem item nem contêiner gravados)
        await falhar(p, new Error('O envio ao Instagram não foi concluído. Use "Publicar de novo".'))
      }
    } catch (err) {
      await falhar(p, err)
    }
  }

  // 2. Aprovados com horário vencido (ou sem horário: sai assim que aprovado), no máximo 3 por chamada
  const prontos = await db
    .select()
    .from(posts)
    .where(and(eq(posts.status, 'aprovado'), or(isNull(posts.agendadoPara), lte(posts.agendadoPara, sql`now()`))))
    .orderBy(asc(posts.agendadoPara))
    .limit(3)

  for (const candidato of prontos) {
    // Trava antes de enviar: só passa quem ainda está "aprovado" na mesma versão.
    // Se outra chamada pegou o post antes, a atualização não acha nada e ele é pulado.
    const [p] = await db
      .update(posts)
      .set({ status: 'publicando', enviadoEm: new Date(), erro: null, containerId: null, itensCarrossel: null, versao: sql`${posts.versao} + 1` })
      .where(and(eq(posts.id, candidato.id), eq(posts.status, 'aprovado'), eq(posts.versao, candidato.versao)))
      .returning()
    if (!p) {
      report.push({ id: candidato.id, result: 'já estava sendo enviado por outra chamada' })
      continue
    }

    try {
      const arquivos = await db
        .select({ tipo: midias.tipo, chave: midias.chave, mime: midias.mime })
        .from(postMidias)
        .innerJoin(midias, eq(midias.id, postMidias.midiaId))
        .where(eq(postMidias.postId, p.id))
        .orderBy(asc(postMidias.ordem))
      const errada = arquivos.find((a) => a.tipo === 'foto' && a.mime !== 'image/jpeg')
      if (errada) throw new Error('O Instagram só aceita fotos em JPG. Envie a foto de novo pelo painel (ele converte sozinho).')
      const media: PostMedia[] = await Promise.all(
        arquivos.map(async (a) => ({ type: a.tipo === 'foto' ? 'image' : 'video', url: await linkDeLeitura(a.chave, VALIDADE_LINK_S) }) as PostMedia)
      )

      if (p.formato === 'carrossel' && media.length > 1) {
        // Etapa 1 agora; o contêiner do carrossel é criado quando todos os itens estiverem prontos
        const itens = await createCarouselItems(media, pessoas(p))
        await db.update(posts).set({ itensCarrossel: itens }).where(eq(posts.id, p.id))
        // Fotos ficam prontas em segundos: até 3 conferências curtas (cerca de 9 s no total).
        // Vídeos que demoram mais ficam para as próximas chamadas do cron.
        let r = await finishCarousel(itens, p.legenda, pessoas(p))
        for (let i = 0; i < 3 && r === 'processando'; i++) {
          await new Promise((ok) => setTimeout(ok, 3000))
          r = await finishCarousel(itens, p.legenda, pessoas(p))
        }
        if (r === 'processando') report.push({ id: p.id, result: 'enviado, processando os vídeos do carrossel' })
        else {
          await db.update(posts).set({ containerId: r.containerId }).where(eq(posts.id, p.id))
          await conferir(p, r.containerId)
        }
        continue
      }

      let capa: string | undefined
      if (p.formato === 'reel' && p.capaMidiaId) {
        const [c] = await db.select({ chave: midias.chave }).from(midias).where(eq(midias.id, p.capaMidiaId))
        if (c) capa = await linkDeLeitura(c.chave, VALIDADE_LINK_S)
      }
      const containerId = await createContainer(p.formato, media, p.legenda, capa, pessoas(p))
      await db.update(posts).set({ containerId }).where(eq(posts.id, p.id))
      await conferir(p, containerId)
    } catch (err) {
      await falhar(p, err)
    }
  }

  return NextResponse.json({ checked: processando.length + prontos.length, report })
}
