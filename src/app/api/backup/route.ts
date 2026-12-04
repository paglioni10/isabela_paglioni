// Backup diário do banco do painel, chamado pelo agendador da Vercel (vercel.json).
// Copia todas as tabelas para um arquivo compactado no R2: backups/AAAA-MM-DD.json.gz.
// Mantém os últimos 30 dias. Para restaurar: npm run backup:restaurar.
//
// Sessões de login ficam de fora: não servem numa restauração (todo mundo entra
// de novo) e seriam um risco se o arquivo vazasse.

import { gzipSync } from 'node:zlib'
import { NextResponse } from 'next/server'
import { getTableName } from 'drizzle-orm'
import { db, schema } from '../../../db'
import { apagar, guardar, listar } from '../../../lib/r2'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Na ordem em que precisam ser restauradas (quem é referenciado vem antes) */
const TABELAS = [
  schema.empresas,
  schema.usuarios,
  schema.passkeys,
  schema.pushInscricoes,
  schema.clientes,
  schema.tiposServico,
  schema.servicos,
  schema.midias,
  schema.categoriasGasto,
  schema.gastos,
  schema.ajustesOrcamento,
  schema.modelosOrcamento,
  schema.orcamentos,
  schema.posts,
  schema.postMidias,
  schema.metricasDia,
]
const DIAS_GUARDADOS = 30

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || request.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  }

  const tabelas: Record<string, unknown[]> = {}
  for (const tabela of TABELAS) tabelas[getTableName(tabela)] = await db.select().from(tabela)

  const agora = new Date()
  const dia = agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  const conteudo = { versao: 1, criadoEm: agora.toISOString(), tabelas }
  const arquivo = gzipSync(Buffer.from(JSON.stringify(conteudo)))
  const chave = `backups/${dia}.json.gz`
  await guardar(chave, arquivo, 'application/gzip')

  // Apaga os backups com mais de 30 dias
  const limite = new Date(agora.getTime() - DIAS_GUARDADOS * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  const antigos = (await listar('backups/')).filter((b) => (b.chave.match(/backups\/(\d{4}-\d{2}-\d{2})/)?.[1] ?? '9999') < limite)
  for (const b of antigos) await apagar(b.chave)

  return NextResponse.json({
    arquivo: chave,
    kb: Math.round(arquivo.length / 1024),
    linhas: Object.fromEntries(Object.entries(tabelas).map(([nome, linhas]) => [nome, linhas.length])),
    apagados: antigos.length,
  })
}
