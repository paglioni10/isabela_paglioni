'use server'

// Ajustes do orçamento e modelos por tipo de serviço (pedem a digital)
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../../db'
import { exigirUsuario } from '../../../../../lib/sessao'
import { paraCentavos } from '../../../../../lib/datas'

type Retorno = { ok: true } | { ok: false; erro: string }

async function confirmado() {
  const u = await exigirUsuario()
  if (!u.confirmado) throw new Error('Confirme com a digital de novo.')
  return u
}

export type DadosAjustes = {
  horaBase: string
  diaria: string
  kmCarro: string
  kmUber: string
  cepSaida: string
  sinalPct: number
  formasPagamento: string
  textoConsignado: string
  assinatura: string
}

export async function salvarAjustes(d: DadosAjustes): Promise<Retorno> {
  let u
  try {
    u = await confirmado()
  } catch (e) {
    return { ok: false, erro: (e as Error).message }
  }
  const horaBase = paraCentavos(d.horaBase)
  const kmCarro = paraCentavos(d.kmCarro)
  const kmUber = paraCentavos(d.kmUber)
  if (!horaBase || kmCarro === null || kmUber === null) return { ok: false, erro: 'Confira a hora base e os valores por km.' }
  const cep = d.cepSaida.replace(/\D/g, '')
  if (cep && cep.length !== 8) return { ok: false, erro: 'O CEP precisa ter 8 números.' }
  const [atual] = await db.select({ cep: schema.ajustesOrcamento.cepSaida }).from(schema.ajustesOrcamento).where(eq(schema.ajustesOrcamento.empresaId, u.empresaId))

  await db
    .update(schema.ajustesOrcamento)
    .set({
      horaBaseCentavos: horaBase,
      diariaAssistenteCentavos: d.diaria.trim() ? paraCentavos(d.diaria) : null,
      kmCarroCentavos: kmCarro,
      kmUberCentavos: kmUber,
      cepSaida: cep || null,
      // Mudou o CEP: as coordenadas são calculadas de novo no próximo orçamento
      ...(atual?.cep !== (cep || null) ? { latSaida: null, lonSaida: null } : {}),
      sinalPct: Math.min(100, Math.max(0, Math.round(d.sinalPct || 0))),
      formasPagamento: d.formasPagamento.trim().slice(0, 200) || 'À vista, cartão ou Pix',
      textoConsignado: d.textoConsignado.trim().slice(0, 500) || null,
      assinatura: d.assinatura.trim().slice(0, 80) || 'At.te, Isa Paglioni',
    })
    .where(eq(schema.ajustesOrcamento.empresaId, u.empresaId))
  revalidatePath('/painel/orcamentos/ajustes')
  return { ok: true }
}

export type DadosModelo = {
  titulo: string
  etapas: string
  escopo: string
  observacoes: string
  dias: number
  horasPorDia: number
  pessoas: number
}

export async function salvarModelo(id: string, d: DadosModelo): Promise<Retorno> {
  let u
  try {
    u = await confirmado()
  } catch (e) {
    return { ok: false, erro: (e as Error).message }
  }
  if (d.titulo.trim().length < 3) return { ok: false, erro: 'Escreva o título.' }
  const inteiro = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n || min)))
  await db
    .update(schema.modelosOrcamento)
    .set({
      titulo: d.titulo.trim().slice(0, 120),
      etapas: d.etapas.slice(0, 3000),
      escopo: d.escopo.trim().slice(0, 300),
      observacoes: d.observacoes.trim().slice(0, 1500) || null,
      dias: inteiro(d.dias, 1, 30),
      horasPorDia: inteiro(d.horasPorDia, 1, 16),
      pessoas: inteiro(d.pessoas, 1, 10),
    })
    .where(and(eq(schema.modelosOrcamento.id, id), eq(schema.modelosOrcamento.empresaId, u.empresaId)))
  revalidatePath('/painel/orcamentos/ajustes')
  return { ok: true }
}
