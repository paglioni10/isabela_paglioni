'use client'

// Microfone do painel: a Isa fala, o Chrome transforma em texto (reconhecimento
// do próprio Android, grátis), o Gemini entende e o painel mostra um cartão por
// ação. Nada é gravado sem ela tocar em "Salvar".

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, CalendarDays, Check, Loader2, Mic, MicOff, Pencil, X } from 'lucide-react'
import { atualizarClienteVoz, entender, remarcar, type Proposta } from './entender'
import { cancelarServico, salvarServico } from '../agenda/acoes'
import { finalizarServico } from '../agenda/finalizar'
import { lancarGasto } from '../gastos/acoes'

/** Hoje em Brasília, "AAAA-MM-DD" (UTC-3 fixo) */
const hojeLocal = () => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)
import { usarDigital } from '../../digital'

type Reconhecedor = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}

const criarReconhecedor = (): Reconhecedor | null => {
  if (typeof window === 'undefined') return null
  const C = (window as unknown as { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor })
  const Classe = C.SpeechRecognition ?? C.webkitSpeechRecognition
  return Classe ? new Classe() : null
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const dataBonita = (dia?: string, hora?: string) => {
  if (!dia) return 'sem data'
  const d = new Date(`${dia}T12:00:00Z`)
  return `${DIAS[d.getUTCDay()]}, ${dia.slice(8, 10)}/${dia.slice(5, 7)}${hora ? `, ${hora}` : ''}`
}
const horaDe = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const reaisDe = (n?: number) => (n ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : null)

export default function Voz({ aoFechar }: { aoFechar: () => void }) {
  const [texto, setTexto] = useState('')
  const [ouvindo, setOuvindo] = useState(false)
  const [suporta, setSuporta] = useState(true)
  const [propostas, setPropostas] = useState<Proposta[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [entendendo, comecar] = useTransition()
  const reconhecedor = useRef<Reconhecedor | null>(null)

  function ouvir() {
    const r = criarReconhecedor()
    if (!r) {
      setSuporta(false)
      return
    }
    setErro(null)
    setPropostas(null)
    setTexto('')
    r.lang = 'pt-BR'
    r.interimResults = true
    r.continuous = false
    let final = ''
    r.onresult = (e) => {
      let parcial = ''
      for (let i = 0; i < e.results.length; i++) {
        const trecho = e.results[i][0].transcript
        if (e.results[i].isFinal) final = trecho
        else parcial += trecho
      }
      setTexto(final || parcial)
    }
    r.onerror = (e) => {
      if (e.error === 'not-allowed') setErro('O microfone está bloqueado. Libere o microfone para o Painel da Isa nos ajustes do celular.')
      else if (e.error === 'network') setErro('Sem internet, a voz não funciona. Use o microfone do teclado para ditar no campo abaixo.')
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setErro('Não deu para ouvir. Tente de novo.')
    }
    r.onend = () => {
      setOuvindo(false)
      if (final.trim()) mandar(final)
    }
    reconhecedor.current = r
    setOuvindo(true)
    r.start()
  }

  function mandar(frase: string) {
    comecar(async () => {
      setErro(null)
      const r = await entender(frase)
      if ("erro" in r) return setErro(r.erro)
      setPropostas(r.propostas)
    })
  }

  // Abre já ouvindo
  useEffect(() => {
    ouvir()
    return () => reconhecedor.current?.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center pt-2">
        <button
          onClick={() => (ouvindo ? reconhecedor.current?.stop() : ouvir())}
          aria-label={ouvindo ? 'Parar de ouvir' : 'Falar'}
          className={`flex h-20 w-20 items-center justify-center rounded-full text-white shadow-lg ${
            ouvindo ? 'animate-pulse bg-pink-700 shadow-pink-700/40' : 'bg-pink-600 shadow-pink-600/30'
          }`}
        >
          {suporta ? <Mic className="h-9 w-9" /> : <MicOff className="h-9 w-9" />}
        </button>
        <p className="mt-2 text-base text-gray-600" role="status">
          {ouvindo ? 'Ouvindo… fale o que precisa' : entendendo ? 'Entendendo…' : suporta ? 'Toque para falar' : 'Este navegador não ouve. Dite pelo teclado.'}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (texto.trim()) mandar(texto)
        }}
      >
        <label className="block">
          <span className="sr-only">O que você falou</span>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            placeholder='Ex.: "marca a mudança da Carla quinta às 8, lá no Pagani"'
            className="w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200"
          />
        </label>
        {texto.trim() && !ouvindo && (
          <button
            disabled={entendendo}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white text-base font-semibold text-pink-800 ring-1 ring-pink-200 disabled:opacity-60"
          >
            {entendendo && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            {propostas ? 'Entender de novo' : 'Entender'}
          </button>
        )}
      </form>

      {erro && (
        <p role="alert" className="rounded-2xl bg-pink-50 px-4 py-3 text-base text-pink-900">
          {erro}
        </p>
      )}

      {propostas?.map((p, i) => (
        <Cartao key={`${i}-${p.acao.acao}`} proposta={p} aoFechar={aoFechar} />
      ))}
    </div>
  )
}

const cartao = 'rounded-2xl bg-white p-4 ring-1 ring-pink-100'
const botaoSalvar =
  'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-pink-600 px-4 text-base font-semibold text-white active:bg-pink-700 disabled:opacity-50'
const botaoCorrigir =
  'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-base font-semibold text-gray-800 ring-1 ring-gray-300'

function Cartao({ proposta: p, aoFechar }: { proposta: Proposta; aoFechar: () => void }) {
  const router = useRouter()
  const a = p.acao
  const [clienteId, setClienteId] = useState(p.clientes.length === 1 ? p.clientes[0].id : '')
  // Gasto: já sugere o serviço mais recente da cliente; nos outros, só quando há um só
  const [servicoId, setServicoId] = useState(
    a.acao === 'lancar_gasto' ? (p.servicos[0]?.id ?? '') : p.servicos.length === 1 ? p.servicos[0].id : ''
  )
  const [categoriaId, setCategoriaId] = useState(p.categoriaId ?? '')
  const [feito, setFeito] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  const cliente = p.clientes.find((c) => c.id === clienteId)
  const servicosDaCliente = p.servicos.filter((s) => !cliente || s.cliente === cliente.nome)

  const executar = (fazer: () => Promise<{ ok: boolean; erro?: string } | { ok: true; id: string }>, mensagem: string) =>
    comecar(async () => {
      setErro(null)
      const r = await fazer()
      if (!r.ok) return setErro('erro' in r && r.erro ? r.erro : 'Não deu certo.')
      setFeito(mensagem)
      router.refresh()
    })

  if (feito)
    return (
      <div className={`${cartao} flex items-center gap-3 ring-green-200`}>
        <Check className="h-6 w-6 text-green-700" aria-hidden="true" />
        <p className="flex-1 text-lg text-gray-900">{feito}</p>
      </div>
    )

  // Escolha da cliente quando o nome bate com mais de uma
  const escolherCliente =
    p.clientes.length > 1 && !clienteId ? (
      <div className="mt-3">
        <p className="text-base font-semibold text-gray-800">Qual {a.cliente}?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {p.clientes.map((c) => (
            <button key={c.id} onClick={() => setClienteId(c.id)} className="min-h-12 rounded-2xl bg-pink-50 px-4 text-base font-semibold text-pink-900">
              {c.nome}
              {c.bairro ? ` (${c.bairro})` : ''}
            </button>
          ))}
        </div>
      </div>
    ) : null

  const erroLinha = erro && (
    <p role="alert" className="mt-2 text-base text-pink-800">
      {erro}
    </p>
  )

  if (a.acao === 'marcar_servico') {
    const nova = p.clientes.length === 0
    const falta = !a.data ? 'o dia' : !a.hora ? 'a hora' : !a.cliente ? 'a cliente' : null
    const params = new URLSearchParams({
      ...(clienteId ? { cliente: clienteId } : {}),
      ...(a.data ? { dia: a.data } : {}),
      ...(a.hora ? { hora: a.hora } : {}),
      ...(p.tipoId ? { tipo: p.tipoId } : {}),
      ...(a.endereco ? { endereco: a.endereco } : {}),
      ...(a.valor ? { valor: String(a.valor) } : {}),
      ...(a.assistentes ? { assistentes: a.assistentes } : {}),
      ...(nova && a.cliente ? { nova: a.cliente } : {}),
    })
    return (
      <div className={cartao}>
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-pink-700">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          Marcar {a.tipo_servico ?? 'serviço'}
        </p>
        <p className="mt-1 text-xl font-semibold text-gray-900">
          {cliente?.nome ?? (nova ? a.cliente : a.cliente)}
          {nova && a.cliente && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-sm text-amber-900">cliente nova</span>}
        </p>
        <p className="text-lg text-gray-700">{dataBonita(a.data, a.hora)}{a.hora_fim ? ` às ${a.hora_fim}` : ''}</p>
        {(a.endereco || cliente?.endereco) && <p className="text-base text-gray-600">📍 {a.endereco || cliente?.endereco}</p>}
        {a.assistentes && <p className="text-base text-gray-600">👩 {a.assistentes}</p>}
        {a.valor ? <p className="text-base text-gray-600">💰 {reaisDe(a.valor)}</p> : null}
        {p.conflitos.length > 0 && (
          <p className="mt-2 flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-base text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            Você já tem {p.conflitos.map((c) => `${c.cliente} (${horaDe(c.inicio).split(', ').pop()})`).join(' e ')} perto desse horário.
          </p>
        )}
        {escolherCliente}
        {falta && <p className="mt-2 text-base text-pink-800">Faltou {falta}. Toque em Corrigir.</p>}
        {erroLinha}
        <div className="mt-3 flex gap-2">
          <Link href={`/painel/agenda/novo?${params}`} onClick={aoFechar} className={botaoCorrigir}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Corrigir
          </Link>
          <button
            disabled={!!falta || ocupado || (p.clientes.length > 1 && !clienteId)}
            onClick={() =>
              executar(
                () =>
                  salvarServico(null, {
                    clienteId,
                    novaCliente: nova ? { nome: a.cliente ?? '', telefone: '' } : null,
                    tipoId: p.tipoId ?? '',
                    dia: a.data!,
                    horaInicio: a.hora!,
                    diaFim: a.data_fim && a.data_fim !== a.data ? a.data_fim : '',
                    horaFim: a.hora_fim ?? '',
                    endereco: a.endereco || cliente?.endereco || '',
                    valor: a.valor ? String(a.valor).replace('.', ',') : '',
                    assistentes: a.assistentes ?? '',
                    observacoes: a.observacoes ?? '',
                  }),
                `Marcado: ${cliente?.nome ?? a.cliente}, ${dataBonita(a.data, a.hora)}`
              )
            }
            className={botaoSalvar}
          >
            Salvar
          </button>
        </div>
      </div>
    )
  }

  if (a.acao === 'remarcar_servico' || a.acao === 'cancelar_servico' || a.acao === 'finalizar_servico') {
    const titulo = { remarcar_servico: 'Remarcar', cancelar_servico: 'Cancelar', finalizar_servico: 'Finalizar' }[a.acao]
    const escolhido = servicosDaCliente.find((s) => s.id === servicoId)
    const semServico = p.clientes.length > 0 && servicosDaCliente.length === 0
    return (
      <div className={cartao}>
        <p className="text-sm font-semibold uppercase tracking-wide text-pink-700">{titulo} serviço</p>
        <p className="mt-1 text-xl font-semibold text-gray-900">{cliente?.nome ?? a.cliente}</p>
        {p.clientes.length === 0 && <p className="mt-1 text-base text-pink-800">Não achei nenhuma cliente com o nome &ldquo;{a.cliente}&rdquo;.</p>}
        {escolherCliente}
        {semServico && <p className="mt-1 text-base text-pink-800">Não achei serviço marcado dela{a.data ? ` em ${dataBonita(a.data)}` : ''}.</p>}
        {servicosDaCliente.length > 1 && (
          <div className="mt-2 space-y-2">
            <p className="text-base font-semibold text-gray-800">Qual serviço?</p>
            {servicosDaCliente.map((s) => (
              <button
                key={s.id}
                onClick={() => setServicoId(s.id)}
                className={`block min-h-12 w-full rounded-2xl px-4 text-left text-base ${s.id === servicoId ? 'bg-pink-600 text-white' : 'bg-pink-50 text-pink-900'}`}
              >
                {horaDe(s.inicio)} · {s.tipo ?? 'serviço'}
              </button>
            ))}
          </div>
        )}
        {escolhido && servicosDaCliente.length === 1 && (
          <p className="text-lg text-gray-700">
            {horaDe(escolhido.inicio)} · {escolhido.tipo ?? 'serviço'}
          </p>
        )}
        {a.acao === 'remarcar_servico' && <p className="mt-1 text-lg font-semibold text-pink-800">Para: {dataBonita(a.data, a.hora)}</p>}
        {erroLinha}
        <div className="mt-3 flex gap-2">
          {escolhido && (
            <Link href={`/painel/agenda/${escolhido.id}`} onClick={aoFechar} className={botaoCorrigir}>
              Abrir
            </Link>
          )}
          <button
            disabled={!escolhido || ocupado || (a.acao === 'remarcar_servico' && (!a.data || !a.hora))}
            onClick={() => {
              if (!escolhido) return
              if (a.acao === 'remarcar_servico') executar(() => remarcar(escolhido.id, a.data!, a.hora!), `Remarcado para ${dataBonita(a.data, a.hora)}`)
              else if (a.acao === 'cancelar_servico') executar(() => cancelarServico(escolhido.id), 'Serviço cancelado')
              else
                executar(async () => {
                  const r = await finalizarServico(escolhido.id)
                  return r
                }, 'Serviço finalizado. Envie as fotos pela página do serviço quando quiser.')
            }}
            className={botaoSalvar}
          >
            {titulo}
          </button>
        </div>
      </div>
    )
  }

  if (a.acao === 'consultar_agenda') {
    return (
      <div className={cartao}>
        <p className="text-sm font-semibold uppercase tracking-wide text-pink-700">
          Agenda {a.data_fim && a.data_fim !== a.data ? `de ${dataBonita(a.data)} a ${dataBonita(a.data_fim)}` : dataBonita(a.data)}
        </p>
        {p.agenda.length === 0 ? (
          <p className="mt-1 text-lg text-gray-900">Livre, nenhum serviço.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {p.agenda.map((s) => (
              <li key={s.id}>
                <Link href={`/painel/agenda/${s.id}`} onClick={aoFechar} className="block py-1 text-lg text-gray-900 underline-offset-4 active:underline">
                  {horaDe(s.inicio)} · <strong>{s.cliente}</strong>
                  {s.tipo ? ` · ${s.tipo}` : ''}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  if (a.acao === 'atualizar_cliente') {
    const itens = [
      a.aniversario_dia && a.aniversario_mes
        ? `Aniversário: ${a.aniversario_dia}/${String(a.aniversario_mes).padStart(2, '0')}${a.aniversario_ano ? `/${a.aniversario_ano}` : ''}`
        : null,
      typeof a.eh_mae === 'boolean' ? (a.eh_mae ? 'É mãe' : 'Não é mãe') : null,
      a.telefone ? `Telefone: ${a.telefone}` : null,
      a.bairro ? `Bairro: ${a.bairro}` : null,
      a.endereco ? `Endereço: ${a.endereco}` : null,
      a.observacoes ? `Anotação: ${a.observacoes}` : null,
    ].filter(Boolean)
    const salvar = async () => {
      let r = await atualizarClienteVoz(clienteId, a)
      if (!r.ok && r.erro === 'precisa-digital') {
        await usarDigital()
        r = await atualizarClienteVoz(clienteId, a)
      }
      return r
    }
    return (
      <div className={cartao}>
        <p className="text-sm font-semibold uppercase tracking-wide text-pink-700">Atualizar cliente</p>
        <p className="mt-1 text-xl font-semibold text-gray-900">{cliente?.nome ?? a.cliente}</p>
        {p.clientes.length === 0 && <p className="mt-1 text-base text-pink-800">Não achei nenhuma cliente com o nome &ldquo;{a.cliente}&rdquo;.</p>}
        {escolherCliente}
        <ul className="mt-1 text-lg text-gray-700">
          {itens.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {erroLinha}
        <div className="mt-3 flex gap-2">
          <button disabled={!clienteId || !itens.length || ocupado} onClick={() => executar(salvar, `Cadastro de ${cliente?.nome} atualizado`)} className={botaoSalvar}>
            Salvar
          </button>
        </div>
      </div>
    )
  }

  if (a.acao === 'lancar_gasto') {
    const dia = a.data ?? hojeLocal()
    const selecao = 'mt-1 w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-base'
    return (
      <div className={cartao}>
        <p className="text-sm font-semibold uppercase tracking-wide text-pink-700">Lançar gasto</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-gray-900">{reaisDe(a.valor) ?? 'Valor?'}</p>
        {a.descricao_gasto && <p className="text-lg text-gray-700">{a.descricao_gasto}</p>}
        <p className="text-base text-gray-600">{dataBonita(dia)}</p>
        <label className="mt-3 block text-base text-gray-700">
          Categoria
          <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className={selecao}>
            {p.categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-2 block text-base text-gray-700">
          Serviço
          <select value={servicoId} onChange={(e) => setServicoId(e.target.value)} className={selecao}>
            <option value="">Nenhum (gasto geral)</option>
            {p.servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {horaDe(s.inicio)} · {s.cliente}
                {s.tipo ? ` · ${s.tipo}` : ''}
              </option>
            ))}
          </select>
        </label>
        {a.cliente && p.servicos.length === 0 && (
          <p className="mt-1 text-sm text-gray-500">Não achei serviço recente de &ldquo;{a.cliente}&rdquo;; dá para lançar como gasto geral.</p>
        )}
        {erroLinha}
        <div className="mt-3 flex gap-2">
          <Link href={`/painel/gastos/novo${servicoId ? `?servico=${servicoId}` : ''}`} onClick={aoFechar} className={botaoCorrigir}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Corrigir
          </Link>
          <button
            disabled={!a.valor || ocupado}
            onClick={() =>
              executar(
                () =>
                  lancarGasto({
                    valor: String(a.valor).replace('.', ','),
                    categoriaId,
                    servicoId,
                    dia,
                    descricao: a.descricao_gasto ?? '',
                  }),
                `Gasto de ${reaisDe(a.valor)} lançado`
              )
            }
            className={botaoSalvar}
          >
            Salvar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`${cartao} flex gap-3`}>
      <X className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
      <p className="text-base text-gray-700">
        Não entendi o que fazer. Tente algo como &ldquo;marca a mudança da Carla quinta às 8&rdquo;, &ldquo;o que eu tenho amanhã?&rdquo; ou &ldquo;cancela a
        Ana de sexta&rdquo;.
      </p>
    </div>
  )
}
