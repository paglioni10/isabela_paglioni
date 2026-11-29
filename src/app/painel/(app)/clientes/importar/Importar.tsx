'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, FileUp, Search } from 'lucide-react'
import { lerVcf, type ContatoVcf } from '../../../../../lib/vcf'
import { formatarTelefone, telefoneDigitos } from '../../../../../lib/clientes'
import { importarClientes } from './acoes'

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

type Linha = ContatoVcf & { chave: number; telefone: string | null; jaCadastrada: boolean }

/**
 * Triagem dos contatos: o arquivo é lido aqui no celular, e só os contatos
 * marcados como clientes são enviados ao servidor.
 */
export default function Importar({ telefonesCadastrados }: { telefonesCadastrados: string[] }) {
  const [linhas, setLinhas] = useState<Linha[] | null>(null)
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set())
  const [busca, setBusca] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [resultado, setResultado] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()

  async function abrir(arquivo: File | undefined) {
    if (!arquivo) return
    setErro(null)
    setResultado(null)
    try {
      const cadastrados = new Set(telefonesCadastrados)
      const contatos = lerVcf(await arquivo.text())
      if (contatos.length === 0) return setErro('Não achei contatos neste arquivo. Ele é um .vcf exportado do app Contatos?')
      setLinhas(
        contatos
          .map((c, chave) => {
            const telefone = c.telefones.map(telefoneDigitos).find(Boolean) ?? null
            return { ...c, chave, telefone, jaCadastrada: !!telefone && cadastrados.has(telefone) }
          })
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      )
      setMarcadas(new Set())
    } catch {
      setErro('Não deu para ler este arquivo.')
    }
  }

  const visiveis = useMemo(() => {
    if (!linhas) return []
    const t = semAcento(busca.trim())
    const d = busca.replace(/\D/g, '')
    return t ? linhas.filter((l) => semAcento(l.nome).includes(t) || (d.length >= 4 && l.telefone?.includes(d))) : linhas
  }, [linhas, busca])

  const alternar = (chave: number) =>
    setMarcadas((atual) => {
      const nova = new Set(atual)
      if (nova.has(chave)) nova.delete(chave)
      else nova.add(chave)
      return nova
    })

  if (resultado)
    return (
      <div className="rounded-2xl bg-white px-5 py-6 text-center ring-1 ring-pink-100">
        <Check className="mx-auto h-10 w-10 text-green-700" aria-hidden="true" />
        <p className="mt-2 text-lg text-gray-900">{resultado}</p>
        <Link href="/painel/clientes" className="mt-5 flex min-h-14 items-center justify-center rounded-2xl bg-pink-600 text-lg font-semibold text-white">
          Ver clientes
        </Link>
      </div>
    )

  if (!linhas)
    return (
      <div>
        <ol className="list-decimal space-y-2 rounded-2xl bg-white py-4 pl-10 pr-5 text-base text-gray-700 ring-1 ring-pink-100">
          <li>No celular, abra o app Contatos.</li>
          <li>
            No menu (⋮ ou ☰), procure <strong>Gerenciar contatos</strong> → <strong>Importar ou exportar</strong> → <strong>Exportar</strong>. Em
            alguns celulares fica em Configurações → Exportar.
          </li>
          <li>Salve o arquivo .vcf no celular.</li>
          <li>Volte aqui e escolha esse arquivo.</li>
        </ol>
        <p className="mt-3 text-base text-gray-600">
          O arquivo é lido aqui mesmo, no celular. Só os contatos que você marcar como clientes são enviados para o painel; família e amigos
          ficam de fora.
        </p>
        <label className="mt-5 flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700">
          <FileUp className="h-6 w-6" aria-hidden="true" />
          Escolher o arquivo .vcf
          <input type="file" accept=".vcf,text/vcard,text/x-vcard" className="sr-only" onChange={(e) => abrir(e.target.files?.[0])} />
        </label>
        {erro && (
          <p role="alert" className="mt-3 text-base text-pink-800">
            {erro}
          </p>
        )}
      </div>
    )

  const escolhidas = linhas.filter((l) => marcadas.has(l.chave))
  return (
    <div>
      <p className="text-lg text-gray-800">
        {linhas.length} contatos no arquivo. Marque quem é cliente.
      </p>
      <div className="sticky top-0 z-10 -mx-5 mt-3 bg-[#FFF5F7] px-5 pb-3 pt-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar nos contatos"
            aria-label="Buscar nos contatos"
            className="w-full rounded-2xl border border-pink-200 bg-white py-3 pl-12 pr-4 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200"
          />
        </div>
      </div>

      <ul className="divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
        {visiveis.map((l) => (
          <li key={l.chave}>
            <label className={`flex min-h-16 items-center gap-4 px-4 py-2 ${l.jaCadastrada ? 'opacity-50' : 'cursor-pointer active:bg-pink-50'}`}>
              <input
                type="checkbox"
                disabled={l.jaCadastrada}
                checked={marcadas.has(l.chave)}
                onChange={() => alternar(l.chave)}
                className="h-6 w-6 shrink-0 accent-pink-600"
              />
              <span className="flex-1">
                <span className="block text-lg text-gray-900">{l.nome || 'Sem nome'}</span>
                <span className="block text-sm text-gray-500">
                  {[
                    l.telefone ? formatarTelefone(l.telefone) : 'sem telefone',
                    l.aniversarioDia && l.aniversarioMes ? `aniversário ${l.aniversarioDia}/${l.aniversarioMes}` : null,
                    l.jaCadastrada ? 'já cadastrada' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {visiveis.length === 0 && <p className="mt-3 text-base text-gray-600">Ninguém com esse nome nos contatos.</p>}

      {erro && (
        <p role="alert" className="mt-3 text-base text-pink-800">
          {erro}
        </p>
      )}

      <div className="sticky bottom-24 mt-4">
        <button
          disabled={escolhidas.length === 0 || ocupado}
          onClick={() =>
            comecar(async () => {
              setErro(null)
              const r = await importarClientes(
                escolhidas.map((l) => ({
                  nome: l.nome,
                  telefone: l.telefone,
                  aniversarioDia: l.aniversarioDia,
                  aniversarioMes: l.aniversarioMes,
                  anoNascimento: l.anoNascimento,
                  email: l.email,
                }))
              )
              if (!r.ok) return setErro(r.erro)
              setResultado(
                `${r.criadas} ${r.criadas === 1 ? 'cliente cadastrada' : 'clientes cadastradas'}.${
                  r.repetidas ? ` ${r.repetidas} já estava${r.repetidas === 1 ? '' : 'm'} no painel.` : ''
                }`
              )
            })
          }
          className="min-h-14 w-full rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white shadow-lg shadow-pink-600/20 active:bg-pink-700 disabled:opacity-50"
        >
          {escolhidas.length === 0 ? 'Marque as clientes' : `Cadastrar ${escolhidas.length} ${escolhidas.length === 1 ? 'cliente' : 'clientes'}`}
        </button>
      </div>
    </div>
  )
}
