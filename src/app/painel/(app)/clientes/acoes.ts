'use server'

// Cadastro de clientes. Dados pessoais: toda ação exige a digital confirmada há pouco.
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db, schema } from '../../../../db'
import { exigirUsuario } from '../../../../lib/sessao'
import { normalizar, telefoneDigitos } from '../../../../lib/clientes'

export type DadosCliente = {
  nome: string
  telefone: string
  email: string
  aniversarioDia: string
  aniversarioMes: string
  anoNascimento: string
  ehMae: boolean
  endereco: string
  bairro: string
  cidade: string
  origem: string
  origemDetalhe: string
  instagram: string
  autorizaImagem: boolean
  autorizaMarcacao: boolean
  observacoes: string
}
type Retorno = { ok: true; id: string } | { ok: false; erro: string }

async function exigirConfirmado() {
  const usuario = await exigirUsuario()
  if (!usuario.confirmado) throw new Error('Confirme com a digital de novo para mexer nos dados das clientes.')
  return usuario
}

const texto = (v: string, max = 300) => v.trim().slice(0, max) || null
const numero = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v.trim()) : null)

function validar(d: DadosCliente) {
  const nome = d.nome.trim()
  if (nome.length < 2) return { erro: 'Escreva o nome da cliente.' }
  const telefone = d.telefone.trim() ? telefoneDigitos(d.telefone) : null
  if (d.telefone.trim() && !telefone) return { erro: 'O telefone não parece certo. Use DDD + número.' }
  const dia = numero(d.aniversarioDia)
  const mes = numero(d.aniversarioMes)
  if ((dia === null) !== (mes === null)) return { erro: 'Aniversário: escolha o dia e o mês.' }
  if (dia !== null && (dia < 1 || dia > 31 || mes! < 1 || mes! > 12)) return { erro: 'Aniversário inválido.' }
  const ano = numero(d.anoNascimento)
  if (ano !== null && (ano < 1900 || ano > new Date().getFullYear())) return { erro: 'Ano de nascimento inválido.' }
  const origem = (schema.ORIGENS_CLIENTE as readonly string[]).includes(d.origem) ? (d.origem as (typeof schema.ORIGENS_CLIENTE)[number]) : null
  const instagram = d.instagram.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '').toLowerCase()
  if (instagram && !/^[a-z0-9._]{1,30}$/.test(instagram)) return { erro: 'O Instagram não parece um perfil válido.' }
  return {
    valores: {
      nome: nome.slice(0, 120),
      nomeBusca: normalizar(nome),
      telefone,
      email: texto(d.email, 120),
      aniversarioDia: dia,
      aniversarioMes: mes,
      anoNascimento: ano,
      ehMae: d.ehMae,
      endereco: texto(d.endereco),
      bairro: texto(d.bairro, 80),
      cidade: texto(d.cidade, 80),
      origem,
      origemDetalhe: texto(d.origemDetalhe, 120),
      instagram: instagram || null,
      autorizaImagem: d.autorizaImagem,
      autorizaMarcacao: d.autorizaMarcacao,
      observacoes: texto(d.observacoes, 2000),
    },
  }
}

export async function salvarCliente(id: string | null, dados: DadosCliente): Promise<Retorno> {
  let usuario
  try {
    usuario = await exigirConfirmado()
  } catch (err) {
    return { ok: false, erro: (err as Error).message }
  }
  const r = validar(dados)
  if ('erro' in r) return { ok: false, erro: r.erro! }

  if (!id) {
    const [nova] = await db
      .insert(schema.clientes)
      .values({ empresaId: usuario.empresaId, ...r.valores })
      .returning({ id: schema.clientes.id })
    revalidatePath('/painel/clientes')
    return { ok: true, id: nova.id }
  }
  const feito = await db
    .update(schema.clientes)
    .set(r.valores)
    .where(and(eq(schema.clientes.id, id), eq(schema.clientes.empresaId, usuario.empresaId)))
    .returning({ id: schema.clientes.id })
  revalidatePath('/painel/clientes')
  return feito.length ? { ok: true, id } : { ok: false, erro: 'Cliente não encontrada.' }
}

/** Apaga a cliente e todo o histórico dela (pedido da própria cliente, LGPD) */
export async function apagarCliente(id: string): Promise<Retorno> {
  let usuario
  try {
    usuario = await exigirConfirmado()
  } catch (err) {
    return { ok: false, erro: (err as Error).message }
  }
  const feito = await db
    .delete(schema.clientes)
    .where(and(eq(schema.clientes.id, id), eq(schema.clientes.empresaId, usuario.empresaId)))
    .returning({ id: schema.clientes.id })
  revalidatePath('/painel/clientes')
  return feito.length ? { ok: true, id } : { ok: false, erro: 'Cliente não encontrada.' }
}
