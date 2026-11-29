'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { apagarCliente, salvarCliente, type DadosCliente } from './acoes'
import { MESES, NOMES_ORIGEM } from '../../../../lib/clientes'

const campo =
  'mt-2 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'
const rotulo = 'block text-lg font-semibold text-gray-900'

export const CLIENTE_VAZIA: DadosCliente = {
  nome: '',
  telefone: '',
  email: '',
  aniversarioDia: '',
  aniversarioMes: '',
  anoNascimento: '',
  ehMae: false,
  endereco: '',
  bairro: '',
  cidade: 'Palhoça',
  origem: '',
  origemDetalhe: '',
  instagram: '',
  autorizaImagem: false,
  autorizaMarcacao: false,
  observacoes: '',
}

export default function FormCliente({ id, inicial }: { id: string | null; inicial: DadosCliente }) {
  const router = useRouter()
  const [d, setD] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  const mudar = (parcial: Partial<DadosCliente>) => setD((atual) => ({ ...atual, ...parcial }))

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          setErro(null)
          const r = await salvarCliente(id, d)
          if ('erro' in r) return setErro(r.erro)
          router.push(`/painel/clientes/${r.id}`)
          router.refresh()
        })
      }}
    >
      <label className="block">
        <span className={rotulo}>Nome</span>
        <input required value={d.nome} onChange={(e) => mudar({ nome: e.target.value })} autoComplete="off" className={campo} />
      </label>

      <label className="block">
        <span className={rotulo}>WhatsApp</span>
        <input
          type="tel"
          inputMode="tel"
          value={d.telefone}
          onChange={(e) => mudar({ telefone: e.target.value })}
          placeholder="(48) 99999-8888"
          className={campo}
        />
      </label>

      <fieldset>
        <legend className={rotulo}>Aniversário</legend>
        <div className="mt-2 grid grid-cols-[5rem_1fr_6rem] gap-2">
          <select aria-label="Dia" value={d.aniversarioDia} onChange={(e) => mudar({ aniversarioDia: e.target.value })} className={`${campo} mt-0`}>
            <option value="">Dia</option>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
          <select aria-label="Mês" value={d.aniversarioMes} onChange={(e) => mudar({ aniversarioMes: e.target.value })} className={`${campo} mt-0`}>
            <option value="">Mês</option>
            {MESES.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <input
            aria-label="Ano (opcional)"
            inputMode="numeric"
            maxLength={4}
            placeholder="Ano"
            value={d.anoNascimento}
            onChange={(e) => mudar({ anoNascimento: e.target.value.replace(/\D/g, '') })}
            className={`${campo} mt-0`}
          />
        </div>
        <span className="mt-1 block text-sm text-gray-500">O ano é opcional.</span>
      </fieldset>

      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={d.ehMae} onChange={(e) => mudar({ ehMae: e.target.checked })} className="h-6 w-6 shrink-0 accent-pink-600" />
        <span className="text-lg text-gray-800">É mãe (recebe mensagem no Dia das Mães)</span>
      </label>

      <label className="block">
        <span className={rotulo}>Endereço</span>
        <input value={d.endereco} onChange={(e) => mudar({ endereco: e.target.value })} placeholder="Rua, número, complemento" className={campo} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={rotulo}>Bairro</span>
          <input value={d.bairro} onChange={(e) => mudar({ bairro: e.target.value })} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Cidade</span>
          <input value={d.cidade} onChange={(e) => mudar({ cidade: e.target.value })} className={campo} />
        </label>
      </div>

      <div>
        <label className="block">
          <span className={rotulo}>Como chegou até você</span>
          <select value={d.origem} onChange={(e) => mudar({ origem: e.target.value })} className={campo}>
            <option value="">Não sei</option>
            {Object.entries(NOMES_ORIGEM).map(([valor, nome]) => (
              <option key={valor} value={valor}>
                {nome}
              </option>
            ))}
          </select>
        </label>
        {d.origem && (
          <input
            aria-label="Detalhe da origem"
            value={d.origemDetalhe}
            onChange={(e) => mudar({ origemDetalhe: e.target.value })}
            placeholder={d.origem === 'indicacao' ? 'Indicada por quem?' : 'Detalhe (opcional)'}
            className={campo}
          />
        )}
      </div>

      <label className="block">
        <span className={rotulo}>Instagram</span>
        <input
          value={d.instagram}
          onChange={(e) => mudar({ instagram: e.target.value })}
          placeholder="@perfil"
          autoCapitalize="none"
          className={campo}
        />
      </label>

      <fieldset className="space-y-1 rounded-2xl bg-white px-4 py-3 ring-1 ring-pink-100">
        <legend className="px-1 text-lg font-semibold text-gray-900">Autorizações</legend>
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={d.autorizaImagem}
            onChange={(e) => mudar({ autorizaImagem: e.target.checked })}
            className="h-6 w-6 shrink-0 accent-pink-600"
          />
          <span className="text-base text-gray-800">Autorizou mostrar fotos da casa no Instagram e no site</span>
        </label>
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={d.autorizaMarcacao}
            onChange={(e) => mudar({ autorizaMarcacao: e.target.checked })}
            className="h-6 w-6 shrink-0 accent-pink-600"
          />
          <span className="text-base text-gray-800">Autorizou ser marcada nos posts</span>
        </label>
      </fieldset>

      <label className="block">
        <span className={rotulo}>E-mail (opcional)</span>
        <input type="email" value={d.email} onChange={(e) => mudar({ email: e.target.value })} autoCapitalize="none" className={campo} />
      </label>

      <label className="block">
        <span className={rotulo}>Observações</span>
        <textarea value={d.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} rows={4} className={campo} />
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

      {id && (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => {
            if (!confirm(`Apagar ${d.nome} e todos os serviços dela? Isso não pode ser desfeito. Use quando a cliente pedir para apagar os dados.`)) return
            comecar(async () => {
              const r = await apagarCliente(id)
              if ('erro' in r) return setErro(r.erro)
              router.push('/painel/clientes')
              router.refresh()
            })
          }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base text-gray-600 active:bg-gray-100"
        >
          <Trash2 className="h-5 w-5" aria-hidden="true" />
          Apagar cliente
        </button>
      )}
    </form>
  )
}
