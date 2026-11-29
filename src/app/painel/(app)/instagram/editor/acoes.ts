'use server'

// Criar e editar posts (só a equipe). A Isa só aprova ou pede ajuste.
import { and, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../../db'
import { exigirUsuario } from '../../../../../lib/sessao'

export type DadosPost = {
  formato: (typeof schema.POST_FORMATOS)[number]
  midias: string[]
  capaMidiaId: string | null
  legenda: string
  /** "AAAA-MM-DDTHH:mm" no horário de Brasília, ou vazio (sai assim que aprovado) */
  agendadoPara: string
  marcacoes: string[]
  collab: boolean
  motivo: string
}
type Retorno = { ok: true; id: string } | { ok: false; erro: string }

const EDITAVEIS = ['rascunho', 'ajuste', 'erro', 'aguardando'] as const

async function exigirEquipe() {
  const usuario = await exigirUsuario()
  if (usuario.papel !== 'equipe') throw new Error('Só a equipe cria e edita posts.')
  return usuario
}

/** Confere as regras do Instagram para cada formato */
async function validar(empresaId: string, d: DadosPost): Promise<string | null> {
  if (!schema.POST_FORMATOS.includes(d.formato)) return 'Escolha o formato.'
  if (d.legenda.length > 2200) return 'A legenda passa de 2.200 caracteres.'
  if (d.marcacoes.length > 20) return 'Marcações demais.'
  const ruim = d.marcacoes.find((m) => !/^[a-z0-9._]{1,30}$/.test(m))
  if (ruim) return `"${ruim}" não parece um perfil do Instagram.`
  if (d.agendadoPara && Number.isNaN(paraData(d.agendadoPara)?.getTime())) return 'Data inválida.'

  const ids = [...new Set([...d.midias, ...(d.capaMidiaId ? [d.capaMidiaId] : [])])]
  const midias = ids.length
    ? await db
        .select({ id: schema.midias.id, tipo: schema.midias.tipo })
        .from(schema.midias)
        .where(and(inArray(schema.midias.id, ids), eq(schema.midias.empresaId, empresaId), eq(schema.midias.estado, 'pronta')))
    : []
  if (midias.length !== ids.length) return 'Alguma foto ou vídeo não foi encontrado. Escolha de novo.'
  const tipos = d.midias.map((id) => midias.find((m) => m.id === id)!.tipo)

  if (d.formato === 'reel' && (tipos.length !== 1 || tipos[0] !== 'video')) return 'Reel precisa de exatamente um vídeo.'
  if (d.formato === 'story' && tipos.length !== 1) return 'Story leva uma foto ou um vídeo.'
  if (d.formato === 'foto' && (tipos.length !== 1 || tipos[0] !== 'foto')) return 'Post de foto leva exatamente uma foto.'
  if (d.formato === 'carrossel' && (tipos.length < 2 || tipos.length > 10)) return 'Carrossel leva de 2 a 10 fotos ou vídeos.'
  if (d.capaMidiaId && midias.find((m) => m.id === d.capaMidiaId)?.tipo !== 'foto') return 'A capa precisa ser uma foto.'
  return null
}

// Brasília está em UTC-3 o ano todo (sem horário de verão desde 2019)
const paraData = (v: string) => (v ? new Date(`${v}:00-03:00`) : null)

function valores(d: DadosPost) {
  const marcacoes = d.marcacoes
  return {
    formato: d.formato,
    legenda: d.legenda,
    agendadoPara: paraData(d.agendadoPara),
    marcacoes,
    collab: d.formato !== 'story' && marcacoes.length > 0 && d.collab,
    motivo: d.motivo.trim() || null,
    capaMidiaId: d.formato === 'reel' ? d.capaMidiaId : null,
  }
}

async function gravarMidias(postId: string, midias: string[]) {
  await db.delete(schema.postMidias).where(eq(schema.postMidias.postId, postId))
  if (midias.length) await db.insert(schema.postMidias).values(midias.map((midiaId, ordem) => ({ postId, midiaId, ordem })))
}

/**
 * Cria ou atualiza. "enviar" manda para a Isa aprovar (e ela é avisada);
 * senão fica como rascunho, ou como estava.
 */
export async function salvarPost(id: string | null, dados: DadosPost, enviar: boolean): Promise<Retorno> {
  const usuario = await exigirEquipe()
  const d = { ...dados, marcacoes: [...new Set(dados.marcacoes.map((m) => m.trim().replace(/^@/, '').toLowerCase()).filter(Boolean))] }
  const erro = await validar(usuario.empresaId, d)
  if (erro) return { ok: false, erro }

  const aviso = enviar ? { status: 'aguardando' as const, notificadoEm: null, lembradoEm: null, feedback: null, erro: null } : {}

  if (!id) {
    const [novo] = await db
      .insert(schema.posts)
      .values({ empresaId: usuario.empresaId, status: 'rascunho', ...valores(d), ...aviso })
      .returning({ id: schema.posts.id })
    await gravarMidias(novo.id, d.midias)
    revalidatePath('/painel/instagram')
    return { ok: true, id: novo.id }
  }

  const r = await db
    .update(schema.posts)
    .set({ ...valores(d), ...aviso, versao: sql`${schema.posts.versao} + 1` })
    .where(and(eq(schema.posts.id, id), eq(schema.posts.empresaId, usuario.empresaId), inArray(schema.posts.status, [...EDITAVEIS])))
    .returning({ id: schema.posts.id })
  if (!r.length) return { ok: false, erro: 'Este post já foi aprovado ou publicado e não pode mais ser editado.' }
  await gravarMidias(id, d.midias)
  revalidatePath('/painel/instagram')
  return { ok: true, id }
}

/** Post com erro: tenta publicar de novo (a Isa já tinha aprovado) */
export async function tentarDeNovo(id: string): Promise<Retorno> {
  const usuario = await exigirEquipe()
  const r = await db
    .update(schema.posts)
    .set({ status: 'aprovado', erro: null, versao: sql`${schema.posts.versao} + 1` })
    .where(and(eq(schema.posts.id, id), eq(schema.posts.empresaId, usuario.empresaId), eq(schema.posts.status, 'erro')))
    .returning({ id: schema.posts.id })
  revalidatePath('/painel/instagram')
  return r.length ? { ok: true, id } : { ok: false, erro: 'Este post não está com erro.' }
}

/** Apaga um rascunho (as fotos continuam na biblioteca) */
export async function excluirRascunho(id: string): Promise<Retorno> {
  const usuario = await exigirEquipe()
  const r = await db
    .delete(schema.posts)
    .where(and(eq(schema.posts.id, id), eq(schema.posts.empresaId, usuario.empresaId), eq(schema.posts.status, 'rascunho')))
    .returning({ id: schema.posts.id })
  revalidatePath('/painel/instagram')
  return r.length ? { ok: true, id } : { ok: false, erro: 'Só rascunhos podem ser apagados.' }
}
