'use server'

// Gastos. Lançar é rápido e não pede a digital (só registra); ver valores e
// apagar pedem, como o resto do financeiro.
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { paraCentavos } from '../../../../lib/datas'

export type DadosGasto = {
  valor: string
  categoriaId: string
  servicoId: string
  dia: string
  descricao: string
  /** Foto do comprovante já guardada (ver comprovante.ts) */
  comprovanteMidiaId?: string
}
type Retorno = { ok: true; id: string } | { ok: false; erro: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Lança um gasto. "novoId" vem do celular: o mesmo envio repetido não duplica. */
export async function lancarGasto(d: DadosGasto, novoId?: string): Promise<Retorno> {
  const usuario = await exigirUsuario()
  const { empresaId } = usuario

  if (novoId && UUID.test(novoId)) {
    const [ja] = await db
      .select({ id: schema.gastos.id })
      .from(schema.gastos)
      .where(and(eq(schema.gastos.id, novoId), eq(schema.gastos.empresaId, empresaId)))
    if (ja) return { ok: true, id: ja.id }
  }

  const valorCentavos = paraCentavos(d.valor)
  if (!valorCentavos) return { ok: false, erro: 'Escreva o valor. Ex.: 40 ou 25,90' }
  if (valorCentavos > 10_000_000) return { ok: false, erro: 'Valor alto demais. Confira.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dia)) return { ok: false, erro: 'Escolha o dia.' }

  // Categoria e serviço precisam ser da empresa
  let categoriaId: string | null = null
  if (d.categoriaId) {
    const [c] = await db
      .select({ id: schema.categoriasGasto.id })
      .from(schema.categoriasGasto)
      .where(and(eq(schema.categoriasGasto.id, d.categoriaId), eq(schema.categoriasGasto.empresaId, empresaId)))
    categoriaId = c?.id ?? null
  }
  let servicoId: string | null = null
  if (d.servicoId) {
    const [s] = await db
      .select({ id: schema.servicos.id })
      .from(schema.servicos)
      .where(and(eq(schema.servicos.id, d.servicoId), eq(schema.servicos.empresaId, empresaId)))
    servicoId = s?.id ?? null
  }

  let comprovanteMidiaId: string | null = null
  if (d.comprovanteMidiaId && UUID.test(d.comprovanteMidiaId)) {
    const [m] = await db
      .select({ id: schema.midias.id })
      .from(schema.midias)
      .where(and(eq(schema.midias.id, d.comprovanteMidiaId), eq(schema.midias.empresaId, empresaId)))
    comprovanteMidiaId = m?.id ?? null
  }

  const [novo] = await db
    .insert(schema.gastos)
    .values({
      ...(novoId && UUID.test(novoId) ? { id: novoId } : {}),
      empresaId,
      categoriaId,
      servicoId,
      valorCentavos,
      dia: d.dia,
      descricao: d.descricao.trim().slice(0, 200) || null,
      comprovanteMidiaId,
      criadoPor: usuario.id,
    })
    .returning({ id: schema.gastos.id })
  revalidatePath('/painel/financeiro')
  if (servicoId) revalidatePath(`/painel/agenda/${servicoId}`)
  return { ok: true, id: novo.id }
}

export async function apagarGasto(id: string): Promise<Retorno> {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) return { ok: false, erro: 'Confirme com a digital para apagar.' }
  const feito = await db
    .delete(schema.gastos)
    .where(and(eq(schema.gastos.id, id), eq(schema.gastos.empresaId, usuario.empresaId)))
    .returning({ id: schema.gastos.id, servicoId: schema.gastos.servicoId })
  revalidatePath('/painel/financeiro')
  if (feito[0]?.servicoId) revalidatePath(`/painel/agenda/${feito[0].servicoId}`)
  return feito.length ? { ok: true, id } : { ok: false, erro: 'Gasto não encontrado.' }
}
