'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Calculator, Car, ChevronDown, Loader2, MapPin, Search, UserPlus, X } from 'lucide-react'
import { calcularDistancia, salvarOrcamento, verMargemReal, type DadosOrcamento } from './acoes'
import { calcular } from '../../../../lib/calculadora'

export type ClienteOpcao = { id: string; nome: string; nomeBusca: string; bairro: string | null }
export type Modelo = {
  tipoId: string
  tipo: string
  titulo: string
  etapas: string
  escopo: string
  observacoes: string | null
  dias: number
  horasPorDia: number
  pessoas: number
}
export type Ajustes = {
  horaBaseCentavos: number
  diariaAssistenteCentavos: number | null
  kmCarroCentavos: number
  kmUberCentavos: number
  temSaida: boolean
}
type Calculo = {
  dias: number
  horasPorDia: number
  pessoas: number
  horaBase: string
  diaria: string
  deslAssistente: string
  kmIda: string
  modo: 'carro' | 'uber'
}

const campo =
  'mt-1 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'
const rotulo = 'block text-lg font-semibold text-gray-900'
const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const paraCentavos = (t: string) => {
  const n = Number(t.replace(/[R$\s.]/g, '').replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null
}
const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

export default function FormOrcamento({
  id,
  inicial,
  calculoInicial,
  clientes,
  modelos,
  ajustes,
}: {
  id: string | null
  inicial: DadosOrcamento
  calculoInicial: Calculo
  clientes: ClienteOpcao[]
  modelos: Modelo[]
  ajustes: Ajustes
}) {
  const router = useRouter()
  const [d, setD] = useState(inicial)
  const [c, setC] = useState<Calculo>(calculoInicial)
  const [busca, setBusca] = useState('')
  const [calcAberta, setCalcAberta] = useState(true)
  const [distancia, setDistancia] = useState<{ carregando: boolean; texto: string | null; lugar?: string | null; mapa?: string }>({ carregando: false, texto: null })
  const [bairroManual, setBairroManual] = useState('')
  const [margem, setMargem] = useState<{ quantidade: number; valorMedioCentavos: number; margemPct: number | null } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  const mudar = (p: Partial<DadosOrcamento>) => setD((a) => ({ ...a, ...p }))
  const mudarC = (p: Partial<Calculo>) => setC((a) => ({ ...a, ...p }))

  const escolhida = clientes.find((x) => x.id === d.clienteId)
  const encontradas = useMemo(() => {
    const t = semAcento(busca)
    return t ? clientes.filter((x) => x.nomeBusca.includes(t) || semAcento(x.bairro ?? '').includes(t)).slice(0, 8) : []
  }, [busca, clientes])

  const resultado = calcular({
    dias: c.dias,
    horasPorDia: c.horasPorDia,
    pessoas: c.pessoas,
    horaBaseCentavos: paraCentavos(c.horaBase) ?? ajustes.horaBaseCentavos,
    diariaAssistenteCentavos: c.diaria.trim() ? paraCentavos(c.diaria) : null,
    deslAssistenteCentavos: paraCentavos(c.deslAssistente) ?? 0,
    kmIda: c.kmIda.trim() ? Number(c.kmIda.replace(',', '.')) : null,
    modo: c.modo,
    kmCarroCentavos: ajustes.kmCarroCentavos,
    kmUberCentavos: ajustes.kmUberCentavos,
  })
  const valorAtual = paraCentavos(d.valor)
  const sobra = valorAtual !== null ? valorAtual - resultado.custosCentavos : null

  // Escolheu o tipo: aplica o modelo (título, etapas, escopo e sugestão da calculadora)
  function aplicarModelo(tipoId: string) {
    const m = modelos.find((x) => x.tipoId === tipoId)
    mudar({ tipoId, ...(m ? { titulo: m.titulo, etapas: m.etapas, escopo: m.escopo, observacoes: m.observacoes ?? '' } : {}) })
    if (m) mudarC({ dias: m.dias, horasPorDia: m.horasPorDia, pessoas: m.pessoas })
  }

  // Margem real dos últimos serviços do mesmo tipo (do financeiro)
  useEffect(() => {
    setMargem(null)
    if (d.tipoId) verMargemReal(d.tipoId).then(setMargem).catch(() => {})
  }, [d.tipoId])

  async function buscarDistancia(endereco?: string) {
    if (!d.clienteId && !endereco) return
    setDistancia({ carregando: true, texto: null })
    const r = await calcularDistancia(d.clienteId, endereco).catch(() => null)
    if (!r || !r.ok) return setDistancia({ carregando: false, texto: r && 'erro' in r ? r.erro : 'Não deu para calcular. Digite os km.' })
    mudarC({ kmIda: String(r.km).replace('.', ',') })
    setDistancia({
      carregando: false,
      texto: `${String(r.km).replace('.', ',')} km de ida, cerca de ${r.minutos} min de carro${r.precisao !== 'rua' ? ` (calculado pelo ${r.precisao})` : ''}`,
      lugar: r.lugar,
      mapa: `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lon}`,
    })
  }

  // Escolheu a cliente: calcula a distância sozinho
  useEffect(() => {
    if (d.clienteId && ajustes.temSaida && !c.kmIda) void buscarDistancia()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.clienteId])

  return (
    <form
      className="space-y-7"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          setErro(null)
          const r = await salvarOrcamento(id, {
            ...d,
            calculo: { ...c, ...resultado, custoKm: c.modo === 'uber' ? ajustes.kmUberCentavos : ajustes.kmCarroCentavos },
          })
          if ('erro' in r) return setErro(r.erro)
          router.push(`/painel/orcamentos/${r.id}`)
          router.refresh()
        })
      }}
    >
      {/* Cliente */}
      <fieldset>
        <legend className={rotulo}>Cliente</legend>
        {d.novaCliente ? (
          <div className="mt-1 space-y-2 rounded-2xl bg-white p-4 ring-1 ring-pink-100">
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-pink-800">Cliente nova</span>
              <button type="button" onClick={() => mudar({ novaCliente: null })} className="text-base text-gray-600 underline">
                Escolher uma cadastrada
              </button>
            </div>
            <input aria-label="Nome" placeholder="Nome" value={d.novaCliente.nome} onChange={(e) => mudar({ novaCliente: { ...d.novaCliente!, nome: e.target.value } })} className={campo} />
            <input
              aria-label="WhatsApp"
              type="tel"
              placeholder="WhatsApp (opcional)"
              value={d.novaCliente.telefone}
              onChange={(e) => mudar({ novaCliente: { ...d.novaCliente!, telefone: e.target.value } })}
              className={campo}
            />
          </div>
        ) : escolhida ? (
          <div className="mt-1 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-pink-100">
            <span className="flex-1">
              <span className="block text-lg font-semibold text-gray-900">{escolhida.nome}</span>
              {escolhida.bairro && <span className="block text-base text-gray-500">{escolhida.bairro}</span>}
            </span>
            <button type="button" aria-label="Trocar cliente" onClick={() => { mudar({ clienteId: '' }); mudarC({ kmIda: '' }); setDistancia({ carregando: false, texto: null }) }} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50">
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>
        ) : (
          <div className="mt-1">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input type="search" aria-label="Buscar cliente" placeholder="Buscar pelo nome ou bairro" value={busca} onChange={(e) => setBusca(e.target.value)} className={`${campo} mt-0 pl-12`} />
            </div>
            {encontradas.length > 0 && (
              <ul className="mt-2 divide-y divide-pink-50 overflow-hidden rounded-2xl bg-white ring-1 ring-pink-100">
                {encontradas.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => { mudar({ clienteId: x.id }); setBusca('') }} className="block min-h-14 w-full px-4 py-2 text-left active:bg-pink-50">
                      <span className="block text-lg text-gray-900">{x.nome}</span>
                      {x.bairro && <span className="block text-sm text-gray-500">{x.bairro}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={() => mudar({ novaCliente: { nome: busca, telefone: '' } })} className="mt-2 flex min-h-12 items-center gap-2 rounded-xl px-1 text-base font-semibold text-pink-700">
              <UserPlus className="h-5 w-5" aria-hidden="true" />
              Cliente nova{busca ? `: ${busca}` : ''}
            </button>
          </div>
        )}
      </fieldset>

      {/* Tipo de serviço */}
      <label className="block">
        <span className={rotulo}>Serviço</span>
        <select value={d.tipoId} onChange={(e) => aplicarModelo(e.target.value)} className={campo}>
          <option value="">Escolha (traz o modelo)</option>
          {modelos.map((m) => (
            <option key={m.tipoId} value={m.tipoId}>
              {m.tipo}
            </option>
          ))}
        </select>
      </label>

      {/* Calculadora: só para ela */}
      <section className="rounded-2xl bg-white ring-2 ring-amber-200">
        <button type="button" onClick={() => setCalcAberta(!calcAberta)} aria-expanded={calcAberta} className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
          <Calculator className="h-6 w-6 text-amber-700" aria-hidden="true" />
          <span className="flex-1">
            <span className="block text-lg font-semibold text-gray-900">Calculadora de preço</span>
            <span className="block text-sm text-amber-800">Só você vê. Nada disto vai para o PDF.</span>
          </span>
          <ChevronDown className={`h-5 w-5 transition-transform ${calcAberta ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {calcAberta && (
          <div className="space-y-4 border-t border-amber-100 px-4 pb-4 pt-3">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['dias', 'Dias'],
                  ['horasPorDia', 'Horas/dia'],
                  ['pessoas', 'Pessoas'],
                ] as const
              ).map(([k, nome]) => (
                <label key={k} className="block text-base text-gray-700">
                  {nome}
                  <input inputMode="numeric" value={c[k] || ''} onChange={(e) => mudarC({ [k]: Number(e.target.value.replace(/\D/g, '')) || 0 })} className={`${campo} text-center`} />
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-base text-gray-700">
                Sua hora (R$)
                <input inputMode="decimal" value={c.horaBase} onChange={(e) => mudarC({ horaBase: e.target.value })} className={campo} />
              </label>
              <label className="block text-base text-gray-700">
                Diária da assistente (R$)
                <input inputMode="decimal" value={c.diaria} onChange={(e) => mudarC({ diaria: e.target.value })} placeholder="quanto você paga" className={campo} />
              </label>
            </div>
            {c.pessoas > 1 && (
              <label className="block text-base text-gray-700">
                Deslocamento da assistente por dia (R$, ida e volta)
                <input inputMode="decimal" value={c.deslAssistente} onChange={(e) => mudarC({ deslAssistente: e.target.value })} placeholder="0" className={campo} />
              </label>
            )}

            <div>
              <div className="flex items-center justify-between">
                <span className="text-base text-gray-700">Deslocamento</span>
                <div className="flex rounded-full bg-gray-100 p-1" role="group" aria-label="Como você vai">
                  {(['carro', 'uber'] as const).map((m) => (
                    <button key={m} type="button" aria-pressed={c.modo === m} onClick={() => mudarC({ modo: m })} className={`min-h-10 rounded-full px-4 text-base font-semibold ${c.modo === m ? 'bg-white text-gray-900 shadow' : 'text-gray-500'}`}>
                      {m === 'carro' ? 'Carro' : 'Uber'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input inputMode="decimal" aria-label="Km de ida" value={c.kmIda} onChange={(e) => mudarC({ kmIda: e.target.value })} placeholder="km de ida" className={`${campo} mt-0 flex-1`} />
                <button type="button" disabled={distancia.carregando || (!d.clienteId && !bairroManual)} onClick={() => buscarDistancia(bairroManual || undefined)} className="flex min-h-12 items-center gap-2 rounded-2xl bg-amber-50 px-3 text-base font-semibold text-amber-900 disabled:opacity-50">
                  {distancia.carregando ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <MapPin className="h-5 w-5" aria-hidden="true" />}
                  Calcular
                </button>
              </div>
              {distancia.lugar && (
                <div className="mt-2 rounded-xl bg-green-50 px-3 py-2 ring-1 ring-green-200">
                  <p className="text-sm text-green-900">O mapa achou:</p>
                  <p className="text-base font-semibold text-gray-900">{distancia.lugar}</p>
                  <p className="text-sm text-gray-600">{distancia.texto}</p>
                  <a href={distancia.mapa} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-10 items-center gap-1 text-base font-semibold text-pink-700 underline">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    Ver no mapa
                  </a>
                  <p className="text-sm text-gray-500">Não é esse lugar? Escreva o bairro e a cidade abaixo e toque em Calcular.</p>
                </div>
              )}
              {distancia.texto && !distancia.lugar && <p className="mt-1 text-sm text-gray-600">{distancia.texto}</p>}
              {(!escolhida || distancia.texto?.includes('sem endereço') || distancia.lugar) && (
                <input aria-label="Bairro e cidade para calcular a distância" value={bairroManual} onChange={(e) => setBairroManual(e.target.value)} placeholder="bairro e cidade (ex.: Barreiros, São José)" className={`${campo} text-base`} />
              )}
              {!ajustes.temSaida && <p className="mt-1 text-sm text-pink-800">Falta o CEP de saída nos ajustes do orçamento.</p>}
            </div>

            <dl className="space-y-1 rounded-xl bg-amber-50/60 px-3 py-3 text-base">
              <div className="flex justify-between"><dt>Suas {resultado.horas} h × {reais(paraCentavos(c.horaBase) ?? ajustes.horaBaseCentavos)}</dt><dd className="tabular-nums">{reais(resultado.trabalhoCentavos)}</dd></div>
              {resultado.assistentes > 0 && (
                <div className="flex justify-between">
                  <dt>{resultado.assistentes === 1 ? 'Assistente' : `${resultado.assistentes} assistentes`} ({c.dias} {c.dias === 1 ? 'diária' : 'diárias'} + deslocamento)</dt>
                  <dd className="tabular-nums">{resultado.assistentesCentavos === null ? 'falta a diária' : reais(resultado.assistentesCentavos)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="flex items-center gap-1"><Car className="h-4 w-4" aria-hidden="true" /> Seu deslocamento ({c.modo === 'uber' ? 'Uber' : 'carro'}, ida e volta{c.dias > 1 ? `, ${c.dias} dias` : ''})</dt>
                <dd className="tabular-nums">{reais(resultado.deslocamentoCentavos)}</dd>
              </div>
              <div className="flex justify-between border-t border-amber-200 pt-1 font-semibold"><dt>Preço sugerido</dt><dd className="tabular-nums">{reais(resultado.sugeridoCentavos)}</dd></div>
              <div className="flex justify-between text-gray-600"><dt>O que você paga (assistentes + deslocamentos)</dt><dd className="tabular-nums">{resultado.assistentesCentavos === null ? 'falta a diária' : reais(resultado.custosCentavos)}</dd></div>
              {sobra !== null && resultado.assistentesCentavos !== null && valorAtual && (
                <div className="flex justify-between font-semibold text-green-800"><dt>Sobra com o valor escolhido</dt><dd className="tabular-nums">{reais(sobra)} ({Math.round((sobra / valorAtual) * 100)}%)</dd></div>
              )}
            </dl>
            {margem && (
              <p className="text-sm text-gray-700">
                Nos últimos {margem.quantidade} serviços deste tipo: valor médio de {reais(margem.valorMedioCentavos)}
                {margem.margemPct !== null ? ` e sobrou em média ${margem.margemPct}% depois dos gastos lançados.` : '.'}
              </p>
            )}
            <button type="button" onClick={() => mudar({ valor: (resultado.sugeridoCentavos / 100).toLocaleString('pt-BR') })} className="min-h-12 w-full rounded-2xl bg-amber-500 px-4 text-base font-semibold text-white active:bg-amber-600">
              Usar o preço sugerido ({reais(resultado.sugeridoCentavos)})
            </button>
          </div>
        )}
      </section>

      {/* O que vai no PDF */}
      <div className="space-y-5">
        <p className="text-sm font-semibold uppercase tracking-wide text-pink-700">O que a cliente vai ver</p>
        <label className="block">
          <span className={rotulo}>Título</span>
          <input value={d.titulo} onChange={(e) => mudar({ titulo: e.target.value })} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Etapas do trabalho</span>
          <span className="block text-sm text-gray-500">Uma por linha.</span>
          <textarea value={d.etapas} onChange={(e) => mudar({ etapas: e.target.value })} rows={7} className={`${campo} leading-relaxed`} />
        </label>
        <label className="block">
          <span className={rotulo}>Escopo</span>
          <input value={d.escopo} onChange={(e) => mudar({ escopo: e.target.value })} placeholder="Ex.: 2 dias de trabalho com uma equipe de 2 personal organizers" className={campo} />
        </label>
        <label className="flex min-h-12 cursor-pointer items-start gap-3">
          <input type="checkbox" checked={d.incluirConsignado} onChange={(e) => mudar({ incluirConsignado: e.target.checked })} className="mt-1 h-6 w-6 shrink-0 accent-pink-600" />
          <span className="text-base text-gray-800">Incluir a nota dos organizadores em consignado</span>
        </label>
        <label className="block">
          <span className={rotulo}>Observações (opcional)</span>
          <textarea value={d.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} rows={2} className={campo} />
        </label>
        <label className="block">
          <span className={rotulo}>Valor</span>
          <input inputMode="decimal" required value={d.valor} onChange={(e) => mudar({ valor: e.target.value })} placeholder="Ex.: 1.800" className={`${campo} text-2xl font-semibold`} />
        </label>
        <div className="grid grid-cols-[6rem_1fr] gap-2">
          <label className="block">
            <span className="text-base font-semibold text-gray-900">Sinal %</span>
            <input inputMode="numeric" value={d.sinalPct || ''} onChange={(e) => mudar({ sinalPct: Number(e.target.value.replace(/\D/g, '')) || 0 })} className={`${campo} text-center`} />
          </label>
          <label className="block">
            <span className="text-base font-semibold text-gray-900">Formas de pagamento</span>
            <input value={d.formasPagamento} onChange={(e) => mudar({ formasPagamento: e.target.value })} className={campo} />
          </label>
        </div>
      </div>

      {erro && (
        <p role="alert" className="rounded-2xl bg-pink-50 px-5 py-3 text-lg text-pink-900">
          {erro}
        </p>
      )}
      <button disabled={ocupado} className="min-h-14 w-full rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60">
        Salvar e ver a prévia
      </button>
    </form>
  )
}
