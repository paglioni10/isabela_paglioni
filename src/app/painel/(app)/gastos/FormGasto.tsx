'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, ScanLine } from 'lucide-react'
import { lancarGasto, type DadosGasto } from './acoes'
import { enviarComprovante } from './comprovante'
import { ehFalhaDeRede, guardarPendencia } from '../pendencias'

type Opcao = { id: string; nome: string }

const campo =
  'mt-2 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'

export default function FormGasto({
  categorias,
  servicos,
  inicial,
}: {
  categorias: Opcao[]
  servicos: Opcao[]
  inicial: DadosGasto
}) {
  const router = useRouter()
  const [d, setD] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [feito, setFeito] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  // ID gerado no celular: o mesmo envio repetido não duplica
  const novoId = useRef(crypto.randomUUID())
  const mudar = (p: Partial<DadosGasto>) => setD((a) => ({ ...a, ...p }))
  const [lendo, setLendo] = useState(false)
  const [avisoFoto, setAvisoFoto] = useState<string | null>(null)

  /** Reduz a foto (cupom não precisa de muita resolução), envia e preenche o que o Gemini leu */
  async function lerFoto(arquivo: File) {
    setLendo(true)
    setAvisoFoto(null)
    try {
      const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
      const escala = Math.min(1, 1600 / Math.max(imagem.width, imagem.height))
      const tela = document.createElement('canvas')
      tela.width = Math.round(imagem.width * escala)
      tela.height = Math.round(imagem.height * escala)
      tela.getContext('2d')!.drawImage(imagem, 0, 0, tela.width, tela.height)
      imagem.close()
      const base64 = tela.toDataURL('image/jpeg', 0.75).split(',')[1]
      const r = await enviarComprovante(base64)
      if (!r.ok) return setAvisoFoto(r.erro)
      const l = r.leitura
      mudar({
        comprovanteMidiaId: r.midiaId,
        ...(l?.valor ? { valor: l.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) } : {}),
        ...(l?.dia ? { dia: l.dia } : {}),
        ...(l?.descricao ? { descricao: l.descricao } : {}),
        ...(l?.categoriaId ? { categoriaId: l.categoriaId } : {}),
      })
      if (!l || !l.valor) setAvisoFoto('Foto anexada, mas não deu para ler o valor. Preencha à mão.')
    } catch (err) {
      setAvisoFoto(ehFalhaDeRede(err) ? 'Sem internet: a leitura do comprovante precisa de internet. Preencha à mão.' : 'Não deu para ler a foto.')
    } finally {
      setLendo(false)
    }
  }

  if (feito)
    return (
      <div className="rounded-2xl bg-white px-5 py-6 text-center ring-1 ring-green-200">
        <Check className="mx-auto h-10 w-10 text-green-700" aria-hidden="true" />
        <p className="mt-2 text-lg text-gray-900">{feito}</p>
        <div className="mt-5 flex gap-2">
          <button
            onClick={() => {
              novoId.current = crypto.randomUUID()
              setD({ ...inicial, servicoId: d.servicoId, dia: d.dia })
              setFeito(null)
            }}
            className="min-h-12 flex-1 rounded-2xl bg-pink-600 text-base font-semibold text-white"
          >
            Lançar outro
          </button>
          <button onClick={() => router.back()} className="min-h-12 flex-1 rounded-2xl bg-white text-base font-semibold text-gray-800 ring-1 ring-gray-300">
            Voltar
          </button>
        </div>
      </div>
    )

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        comecar(async () => {
          setErro(null)
          const resumo = `Gasto: R$ ${d.valor} · ${categorias.find((c) => c.id === d.categoriaId)?.nome ?? 'sem categoria'}`
          try {
            const r = await lancarGasto(d, novoId.current)
            if ('erro' in r) return setErro(r.erro)
            setFeito('Gasto lançado.')
            router.refresh()
          } catch (err) {
            if (!ehFalhaDeRede(err)) return setErro('Não deu certo. Tente de novo.')
            // Sem internet: guarda no celular e envia quando a internet voltar
            await guardarPendencia({ tipo: 'lancarGasto', novoId: novoId.current, dados: d, resumo })
            setFeito('Sem internet: o gasto ficou guardado no celular e vai assim que a internet voltar.')
          }
        })
      }}
    >
      <div>
        <label
          className={`flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-lg font-semibold ring-1 ${
            d.comprovanteMidiaId ? 'bg-green-50 text-green-900 ring-green-200' : 'bg-white text-pink-800 ring-pink-200 active:bg-pink-50'
          }`}
        >
          {lendo ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ScanLine className="h-5 w-5" aria-hidden="true" />}
          {lendo ? 'Lendo o comprovante…' : d.comprovanteMidiaId ? 'Comprovante anexado ✓ (trocar)' : 'Foto do comprovante'}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={lendo}
            onChange={(e) => {
              const arquivo = e.target.files?.[0]
              e.target.value = ''
              if (arquivo) void lerFoto(arquivo)
            }}
          />
        </label>
        <p className="mt-1 text-sm text-gray-500">O valor, o dia e a categoria são preenchidos sozinhos. Confira antes de lançar.</p>
        {avisoFoto && <p className="mt-1 text-base text-amber-800">{avisoFoto}</p>}
      </div>

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Valor</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-2xl text-gray-500">R$</span>
          <input
            inputMode="decimal"
            required
            autoFocus
            value={d.valor}
            onChange={(e) => mudar({ valor: e.target.value })}
            placeholder="0,00"
            className={`${campo} pl-14 text-3xl font-semibold tabular-nums`}
          />
        </div>
      </label>

      <fieldset>
        <legend className="text-lg font-semibold text-gray-900">Com o quê</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {categorias.map((c) => (
            <label
              key={c.id}
              className={`flex min-h-12 cursor-pointer items-center rounded-full px-4 text-base font-semibold ring-1 ${
                d.categoriaId === c.id ? 'bg-pink-600 text-white ring-pink-600' : 'bg-white text-gray-700 ring-pink-200'
              }`}
            >
              <input type="radio" name="categoria" className="sr-only" checked={d.categoriaId === c.id} onChange={() => mudar({ categoriaId: c.id })} />
              {c.nome}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">De qual serviço?</span>
        <select value={d.servicoId} onChange={(e) => mudar({ servicoId: e.target.value })} className={campo}>
          <option value="">Nenhum (gasto geral, ex.: compra de etiquetas)</option>
          {servicos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Dia</span>
        <input type="date" required value={d.dia} onChange={(e) => mudar({ dia: e.target.value })} className={campo} />
      </label>

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Descrição (opcional)</span>
        <input value={d.descricao} onChange={(e) => mudar({ descricao: e.target.value })} placeholder="Ex.: estacionamento no centro" className={campo} />
      </label>

      {erro && (
        <p role="alert" className="rounded-2xl bg-pink-50 px-5 py-3 text-lg text-pink-900">
          {erro}
        </p>
      )}

      <button disabled={ocupado} className="min-h-14 w-full rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60">
        Lançar gasto
      </button>
    </form>
  )
}
