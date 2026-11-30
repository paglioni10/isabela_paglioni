'use server'

// Foto do comprovante: guarda no R2 (privado) e pede ao Gemini para ler valor,
// data, descrição e categoria. Devolve tudo para preencher o formulário; o gasto
// só é lançado quando a Isa tocar em "Lançar gasto".
import { and, asc, eq } from 'drizzle-orm'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { guardar } from '../../../../lib/r2'
import { hojeSP } from '../../../../lib/datas'
import { lerComprovante } from '../../../../lib/comprovante-gemini'
import { normalizar } from '../../../../lib/clientes'

const LIMITE = 2 * 1024 * 1024

export async function enviarComprovante(base64: string) {
  const usuario = await exigirUsuario()
  const bytes = Buffer.from(base64, 'base64')
  // JPG começa com FF D8
  if (bytes.length < 1000 || bytes.length > LIMITE || bytes[0] !== 0xff || bytes[1] !== 0xd8)
    return { ok: false as const, erro: 'A foto não chegou certa. Tente de novo.' }

  const id = crypto.randomUUID()
  const chave = `${usuario.empresaId}/comprovantes/${id}.jpg`
  await guardar(chave, bytes, 'image/jpeg')
  await db.insert(schema.midias).values({
    id,
    empresaId: usuario.empresaId,
    chave,
    tipo: 'foto',
    mime: 'image/jpeg',
    bytes: bytes.length,
    estado: 'pronta',
    criadoPor: usuario.id,
  })

  // Leitura do comprovante: se falhar, a foto continua anexada e ela preenche à mão
  const chaveGemini = process.env.GEMINI_API_KEY?.trim()
  if (!chaveGemini) return { ok: true as const, midiaId: id, leitura: null }
  const categorias = await db
    .select({ id: schema.categoriasGasto.id, nome: schema.categoriasGasto.nome })
    .from(schema.categoriasGasto)
    .where(and(eq(schema.categoriasGasto.empresaId, usuario.empresaId), eq(schema.categoriasGasto.ativo, true)))
    .orderBy(asc(schema.categoriasGasto.ordem))
  try {
    const l = await lerComprovante(base64, categorias.map((c) => c.nome), chaveGemini, hojeSP())
    const categoriaId = l.categoria ? categorias.find((c) => normalizar(c.nome) === normalizar(l.categoria!))?.id : undefined
    return { ok: true as const, midiaId: id, leitura: { valor: l.valor, dia: l.data, descricao: l.descricao, categoriaId } }
  } catch {
    return { ok: true as const, midiaId: id, leitura: null }
  }
}
