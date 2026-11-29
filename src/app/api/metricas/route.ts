// Contador anônimo de visitas e cliques no WhatsApp.
// Não usa cookie, não grava IP nem nada que identifique a pessoa: só soma números
// por dia, por botão e por origem da visita (Instagram, Google, direto...).
// Os totais ficam na tabela metricas_dia, uma linha por dia.

import { NextResponse } from 'next/server'
import { asc, sql } from 'drizzle-orm'
import { db, schema } from '../../../db'

export const dynamic = 'force-dynamic'

const ORIGENS = ['instagram', 'facebook', 'google', 'bing', 'whatsapp', 'ia', 'outro_site', 'direto'] as const
const NADA = () => new NextResponse(null, { status: 204 })

// O site é da Isa: a primeira empresa cadastrada. Guardado entre chamadas.
let empresaDoSite: string | null = null
async function empresa() {
  if (!empresaDoSite) {
    const [e] = await db.select({ id: schema.empresas.id }).from(schema.empresas).orderBy(asc(schema.empresas.criadoEm)).limit(1)
    empresaDoSite = e?.id ?? null
  }
  return empresaDoSite
}

/** Soma 1 na chave de um campo jsonb, criando a chave se não existir */
const mais1 = (coluna: string, chave: string) =>
  sql`jsonb_set(${sql.raw(`metricas_dia.${coluna}`)}, ${`{${chave}}`}::text[], to_jsonb(coalesce((${sql.raw(`metricas_dia.${coluna}`)}->>${chave})::int, 0) + 1))`

export async function POST(request: Request) {
  // Só conta o que vem do próprio site
  const de = request.headers.get('origin') ?? request.headers.get('referer') ?? ''
  if (!/^https?:\/\/(www\.)?(isapaglioni\.com\.br|localhost(:\d+)?)(\/|$)/.test(de)) return NADA()
  if (/bot|crawler|spider|preview|headless/i.test(request.headers.get('user-agent') ?? '')) return NADA()

  let corpo: { tipo?: string; local?: string; origem?: string }
  try {
    corpo = JSON.parse(await request.text())
  } catch {
    return NADA()
  }
  const origem = (ORIGENS as readonly string[]).includes(corpo.origem ?? '') ? corpo.origem! : 'direto'
  if (corpo.tipo !== 'visita' && corpo.tipo !== 'clique') return NADA()
  // Nome do botão: só letras, números e _
  const local = corpo.tipo === 'clique' ? (corpo.local ?? '').toLowerCase().replace(/-/g, '_') : ''
  if (corpo.tipo === 'clique' && !/^[a-z0-9_]{1,40}$/.test(local)) return NADA()

  const dia = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) // AAAA-MM-DD
  try {
    const empresaId = await empresa()
    if (!empresaId) return NADA()
    const visita = corpo.tipo === 'visita'
    await db
      .insert(schema.metricasDia)
      .values({
        empresaId,
        dia,
        visitas: visita ? 1 : 0,
        cliques: visita ? 0 : 1,
        visitasPorOrigem: visita ? { [origem]: 1 } : {},
        cliquesPorOrigem: visita ? {} : { [origem]: 1 },
        cliquesPorLocal: visita ? {} : { [local]: 1 },
      })
      .onConflictDoUpdate({
        target: [schema.metricasDia.empresaId, schema.metricasDia.dia],
        set: visita
          ? { visitas: sql`metricas_dia.visitas + 1`, visitasPorOrigem: mais1('visitas_por_origem', origem) }
          : {
              cliques: sql`metricas_dia.cliques + 1`,
              cliquesPorOrigem: mais1('cliques_por_origem', origem),
              cliquesPorLocal: mais1('cliques_por_local', local),
            },
      })
  } catch (err) {
    console.error('Contador não registrado:', err instanceof Error ? err.message : err)
  }
  return NADA()
}
