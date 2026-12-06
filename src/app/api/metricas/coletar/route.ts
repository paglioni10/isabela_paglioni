// Coleta diária das métricas (Instagram e, quando configurado, Google Search Console).
// Chamado pelo cron da Vercel (vercel.json) às 6h de Brasília.
import { NextResponse } from 'next/server'
import { asc } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { coletarInstagram } from '../../../../lib/instagram-metricas'
import { coletarGoogle } from '../../../../lib/search-console'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  if (!segredo || request.headers.get('authorization') !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: 'não autorizado' }, { status: 401 })
  }

  // As credenciais do Instagram e do Google são da Isa: hoje só existe a empresa dela
  const [empresa] = await db.select({ id: schema.empresas.id }).from(schema.empresas).orderBy(asc(schema.empresas.criadoEm)).limit(1)
  if (!empresa) return NextResponse.json({ error: 'sem empresa' }, { status: 500 })

  // Uma fonte com erro não impede a outra
  const resultado: Record<string, unknown> = {}
  const fontes = { instagram: coletarInstagram, google: coletarGoogle }
  await Promise.all(
    Object.entries(fontes).map(async ([nome, coletar]) => {
      try {
        resultado[nome] = await coletar(empresa.id)
      } catch (e) {
        resultado[nome] = { erro: e instanceof Error ? e.message : String(e) }
      }
    })
  )
  const falhou = Object.values(resultado).some((r) => r && typeof r === 'object' && 'erro' in r)
  return NextResponse.json(resultado, { status: falhou ? 500 : 200 })
}
