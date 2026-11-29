'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Search, UserPlus, X } from 'lucide-react'
import { salvarServico, type DadosServico } from './acoes'
import { ehFalhaDeRede, guardarPendencia } from '../pendencias'

export type ClienteOpcao = { id: string; nome: string; nomeBusca: string; bairro: string | null; endereco: string }
type Tipo = { id: string; nome: string }

const campo =
  'mt-2 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'
const rotulo = 'block text-lg font-semibold text-gray-900'
const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

export default function FormServico({
  id,
  inicial,
  clientes,
  tipos,
  valorOculto,
}: {
  id: string | null
  inicial: DadosServico
  clientes: ClienteOpcao[]
  tipos: Tipo[]
  /** Editando sem a digital: o valor já existe mas não aparece */
  valorOculto: boolean
}) {
  const router = useRouter()
  const [d, setD] = useState(inicial)
  const [busca, setBusca] = useState('')
  const [maisDeUmDia, setMaisDeUmDia] = useState(!!inicial.diaFim && inicial.diaFim !== inicial.dia)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  // ID gerado no celular: se o mesmo envio chegar duas vezes, o serviço não duplica
  const novoId = useRef(crypto.randomUUID())
  const mudar = (parcial: Partial<DadosServico>) => setD((atual) => ({ ...atual, ...parcial }))

  const escolhida = clientes.find((c) => c.id === d.clienteId)
  const encontradas = useMemo(() => {
    const t = semAcento(busca)
    return t ? clientes.filter((c) => c.nomeBusca.includes(t) || semAcento(c.bairro ?? '').includes(t)).slice(0, 8) : []
  }, [busca, clientes])

  function escolher(c: ClienteOpcao) {
    // Endereço da cliente vira o endereço do serviço (dá para mudar, ex.: casa nova na mudança)
    mudar({ clienteId: c.id, novaCliente: null, endereco: d.endereco || c.endereco })
    setBusca('')
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          setErro(null)
          const dados = { ...d, diaFim: maisDeUmDia ? d.diaFim : '' }
          try {
            const r = await salvarServico(id, dados, novoId.current)
            if ('erro' in r) return setErro(r.erro)
            router.push(`/painel/agenda/${r.id}`)
            router.refresh()
          } catch (err) {
            if (!ehFalhaDeRede(err)) return setErro('Não deu certo. Tente de novo.')
            // Sem internet: guarda no celular e envia quando a internet voltar
            const nome = clientes.find((c) => c.id === d.clienteId)?.nome ?? d.novaCliente?.nome ?? 'cliente'
            await guardarPendencia({
              tipo: 'salvarServico',
              servicoId: id,
              novoId: novoId.current,
              dados,
              resumo: `${id ? 'Editar' : 'Marcar'} serviço: ${nome}, ${d.dia.split('-').reverse().slice(0, 2).join('/')} às ${d.horaInicio}`,
            })
            router.push('/painel/agenda')
          }
        })
      }}
    >
      <fieldset>
        <legend className={rotulo}>Cliente</legend>
        {d.novaCliente ? (
          <div className="mt-2 space-y-2 rounded-2xl bg-white p-4 ring-1 ring-pink-100">
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-pink-800">Cliente nova</span>
              <button type="button" onClick={() => mudar({ novaCliente: null })} className="text-base text-gray-600 underline">
                Escolher uma cadastrada
              </button>
            </div>
            <input
              aria-label="Nome da cliente nova"
              placeholder="Nome"
              value={d.novaCliente.nome}
              onChange={(e) => mudar({ novaCliente: { ...d.novaCliente!, nome: e.target.value } })}
              className={campo}
            />
            <input
              aria-label="WhatsApp da cliente nova"
              type="tel"
              inputMode="tel"
              placeholder="WhatsApp (opcional)"
              value={d.novaCliente.telefone}
              onChange={(e) => mudar({ novaCliente: { ...d.novaCliente!, telefone: e.target.value } })}
              className={campo}
            />
            <p className="text-sm text-gray-500">Depois você completa o cadastro dela em Clientes.</p>
          </div>
        ) : escolhida ? (
          <div className="mt-2 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-pink-100">
            <span className="flex-1">
              <span className="block text-lg font-semibold text-gray-900">{escolhida.nome}</span>
              {escolhida.bairro && <span className="block text-base text-gray-500">{escolhida.bairro}</span>}
            </span>
            <button
              type="button"
              aria-label="Trocar cliente"
              onClick={() => mudar({ clienteId: '' })}
              className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>
        ) : (
          <div className="mt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="search"
                aria-label="Buscar cliente"
                placeholder="Buscar pelo nome ou bairro"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className={`${campo} mt-0 pl-12`}
              />
            </div>
            {encontradas.length > 0 && (
              <ul className="mt-2 divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
                {encontradas.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => escolher(c)} className="block min-h-14 w-full px-4 py-2 text-left active:bg-pink-50">
                      <span className="block text-lg text-gray-900">{c.nome}</span>
                      {c.bairro && <span className="block text-sm text-gray-500">{c.bairro}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {busca && encontradas.length === 0 && <p className="mt-2 text-base text-gray-600">Ninguém com esse nome.</p>}
            <button
              type="button"
              onClick={() => mudar({ novaCliente: { nome: busca, telefone: '' } })}
              className="mt-2 flex min-h-12 items-center gap-2 rounded-xl px-1 text-base font-semibold text-pink-700 active:bg-pink-50"
            >
              <UserPlus className="h-5 w-5" aria-hidden="true" />
              Cliente nova{busca ? `: ${busca}` : ''}
            </button>
          </div>
        )}
      </fieldset>

      <label className="block">
        <span className={rotulo}>Tipo de serviço</span>
        <select value={d.tipoId} onChange={(e) => mudar({ tipoId: e.target.value })} className={campo}>
          <option value="">Escolha</option>
          {tipos.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nome}
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <label className="block">
          <span className={rotulo}>Dia</span>
          <input type="date" required value={d.dia} onChange={(e) => mudar({ dia: e.target.value })} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Início</span>
          <input type="time" required step={900} value={d.horaInicio} onChange={(e) => mudar({ horaInicio: e.target.value })} className={campo} />
        </label>
      </div>

      <div>
        <div className="grid grid-cols-[1fr_8rem] items-end gap-3">
          {maisDeUmDia ? (
            <label className="block">
              <span className={rotulo}>Termina no dia</span>
              <input type="date" value={d.diaFim} min={d.dia} onChange={(e) => mudar({ diaFim: e.target.value })} className={campo} />
            </label>
          ) : (
            <label className="flex min-h-14 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={maisDeUmDia}
                onChange={(e) => {
                  setMaisDeUmDia(e.target.checked)
                  if (e.target.checked && !d.diaFim) mudar({ diaFim: d.dia })
                }}
                className="h-6 w-6 shrink-0 accent-pink-600"
              />
              <span className="text-base text-gray-800">Mais de um dia</span>
            </label>
          )}
          <label className="block">
            <span className={rotulo}>Fim</span>
            <input type="time" step={900} value={d.horaFim} onChange={(e) => mudar({ horaFim: e.target.value })} className={campo} />
          </label>
        </div>
        {maisDeUmDia && (
          <button type="button" onClick={() => setMaisDeUmDia(false)} className="mt-1 text-base text-gray-600 underline">
            É num dia só
          </button>
        )}
      </div>

      <label className="block">
        <span className={rotulo}>Endereço do serviço</span>
        <input value={d.endereco} onChange={(e) => mudar({ endereco: e.target.value })} placeholder="Rua, número, bairro" className={campo} />
        <span className="mt-1 block text-sm text-gray-500">Na mudança, pode ser o endereço da casa nova.</span>
      </label>

      <label className="block">
        <span className={rotulo}>Valor combinado</span>
        <input
          inputMode="decimal"
          value={d.valor}
          onChange={(e) => mudar({ valor: e.target.value })}
          placeholder={valorOculto ? 'Já definido (confirme a digital para ver)' : 'Ex.: 1.800'}
          className={campo}
        />
        {valorOculto && <span className="mt-1 block text-sm text-gray-500">Deixe vazio para manter o valor que já está salvo.</span>}
      </label>

      <label className="block">
        <span className={rotulo}>Assistentes</span>
        <input value={d.assistentes} onChange={(e) => mudar({ assistentes: e.target.value })} placeholder="Quem vai junto" className={campo} />
      </label>

      <label className="block">
        <span className={rotulo}>Observações</span>
        <textarea value={d.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} rows={3} className={campo} />
      </label>

      {erro && (
        <p role="alert" className="rounded-2xl bg-pink-50 px-5 py-3 text-lg text-pink-900">
          {erro}
        </p>
      )}

      <button
        disabled={ocupado}
        className="min-h-14 w-full rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60"
      >
        Salvar
      </button>
    </form>
  )
}
