'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp, Play, RotateCcw, Send, Trash2, X } from 'lucide-react'
import { excluirRascunho, salvarPost, tentarDeNovo, type DadosPost } from './acoes'

export type ItemBiblioteca = { id: string; tipo: 'foto' | 'video'; url: string }
type Props = {
  id: string | null
  status: string | null
  feedback: string | null
  erro: string | null
  inicial: DadosPost
  biblioteca: ItemBiblioteca[]
}

const FORMATOS = [
  { valor: 'reel', rotulo: 'Reel', dica: 'Um vídeo' },
  { valor: 'carrossel', rotulo: 'Carrossel', dica: '2 a 10 itens' },
  { valor: 'foto', rotulo: 'Foto', dica: 'Uma foto' },
  { valor: 'story', rotulo: 'Story', dica: 'Foto ou vídeo' },
] as const

const campo =
  'mt-2 w-full rounded-2xl border border-pink-200 bg-white px-4 py-3 text-lg focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-200'

function Miniatura({ item, className = '' }: { item: ItemBiblioteca; className?: string }) {
  return item.tipo === 'foto' ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.url} alt="" loading="lazy" className={`h-full w-full object-cover ${className}`} />
  ) : (
    <span className="relative block h-full w-full">
      <video src={`${item.url}#t=0.5`} preload="metadata" muted playsInline className={`h-full w-full object-cover ${className}`} />
      <Play className="absolute bottom-1.5 right-1.5 h-4 w-4 fill-white text-white drop-shadow" aria-hidden="true" />
    </span>
  )
}

export default function Editor({ id, status, feedback, erro: erroDoPost, inicial, biblioteca }: Props) {
  const router = useRouter()
  const [d, setD] = useState<DadosPost>(inicial)
  const [marcacoesTexto, setMarcacoesTexto] = useState(inicial.marcacoes.map((m) => '@' + m).join(' '))
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, comecar] = useTransition()
  const mudar = (parcial: Partial<DadosPost>) => setD((atual) => ({ ...atual, ...parcial }))
  const porId = (mid: string) => biblioteca.find((b) => b.id === mid)

  const alternarMidia = (mid: string) =>
    mudar({ midias: d.midias.includes(mid) ? d.midias.filter((x) => x !== mid) : [...d.midias, mid] })
  const mover = (i: number, passo: number) => {
    const lista = [...d.midias]
    const [item] = lista.splice(i, 1)
    lista.splice(i + passo, 0, item)
    mudar({ midias: lista })
  }

  const salvar = (enviar: boolean) =>
    comecar(async () => {
      setErro(null)
      const marcacoes = marcacoesTexto.split(/[\s,]+/).filter(Boolean)
      const r = await salvarPost(id, { ...d, marcacoes }, enviar)
      if ('erro' in r) return setErro(r.erro)
      router.push('/painel/instagram')
      router.refresh()
    })

  const temMarcacao = marcacoesTexto.trim().length > 0
  const fotos = biblioteca.filter((b) => b.tipo === 'foto')

  return (
    <div className="space-y-7">
      {status === 'ajuste' && feedback && (
        <p className="rounded-2xl bg-amber-50 px-5 py-4 text-lg text-amber-900 ring-1 ring-amber-200">
          <strong>A Isa pediu:</strong> “{feedback}”
        </p>
      )}
      {status === 'erro' && erroDoPost && (
        <div className="rounded-2xl bg-pink-50 px-5 py-4 ring-1 ring-pink-200">
          <p className="text-lg text-pink-900">
            <strong>Erro ao publicar:</strong> {erroDoPost}
          </p>
          <button
            disabled={ocupado}
            onClick={() =>
              comecar(async () => {
                const r = await tentarDeNovo(id!)
                if ('erro' in r) return setErro(r.erro)
                router.push('/painel/instagram')
                router.refresh()
              })
            }
            className="mt-3 flex min-h-12 items-center gap-2 rounded-xl bg-white px-4 text-base font-semibold text-pink-800 ring-1 ring-pink-200"
          >
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
            Publicar de novo como está
          </button>
        </div>
      )}

      <fieldset>
        <legend className="text-lg font-semibold text-gray-900">Formato</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {FORMATOS.map((f) => (
            <label
              key={f.valor}
              className={`flex min-h-16 cursor-pointer flex-col justify-center rounded-2xl px-4 py-2 ring-1 ${
                d.formato === f.valor ? 'bg-pink-50 ring-2 ring-pink-500' : 'bg-white ring-pink-100'
              }`}
            >
              <input type="radio" name="formato" value={f.valor} checked={d.formato === f.valor} onChange={() => mudar({ formato: f.valor })} className="sr-only" />
              <span className="text-lg font-semibold text-gray-900">{f.rotulo}</span>
              <span className="text-sm text-gray-500">{f.dica}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Fotos e vídeos</h2>
          <Link href="/painel/fotos" className="text-base font-semibold text-pink-700">
            Enviar novos
          </Link>
        </div>

        {d.midias.length > 0 && (
          <ol className="mt-3 space-y-2">
            {d.midias.map((mid, i) => {
              const item = porId(mid)
              return (
                <li key={mid} className="flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-pink-100">
                  <span className="w-6 text-center text-base font-semibold text-pink-800">{i + 1}</span>
                  <span className="block h-16 w-16 overflow-hidden rounded-xl bg-pink-50">{item && <Miniatura item={item} />}</span>
                  <span className="flex-1 text-base text-gray-600">{item?.tipo === 'video' ? 'Vídeo' : 'Foto'}</span>
                  <button aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50 disabled:opacity-30">
                    <ArrowUp className="h-5 w-5" />
                  </button>
                  <button
                    aria-label="Descer"
                    disabled={i === d.midias.length - 1}
                    onClick={() => mover(i, 1)}
                    className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50 disabled:opacity-30"
                  >
                    <ArrowDown className="h-5 w-5" />
                  </button>
                  <button aria-label="Tirar do post" onClick={() => alternarMidia(mid)} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-pink-50">
                    <X className="h-5 w-5" />
                  </button>
                </li>
              )
            })}
          </ol>
        )}

        <p className="mt-4 text-base text-gray-600">Toque para incluir ou tirar:</p>
        {biblioteca.length === 0 ? (
          <p className="mt-2 text-base text-gray-600">Nenhuma foto enviada ainda.</p>
        ) : (
          <ul className="mt-2 grid grid-cols-4 gap-1.5">
            {biblioteca.map((b) => {
              const posicao = d.midias.indexOf(b.id)
              return (
                <li key={b.id}>
                  <button
                    onClick={() => alternarMidia(b.id)}
                    aria-pressed={posicao >= 0}
                    aria-label={`${b.tipo === 'video' ? 'Vídeo' : 'Foto'}${posicao >= 0 ? `, item ${posicao + 1} do post` : ''}`}
                    className={`relative block aspect-square w-full overflow-hidden rounded-xl bg-pink-50 ${posicao >= 0 ? 'ring-4 ring-pink-500' : ''}`}
                  >
                    <Miniatura item={b} />
                    {posicao >= 0 && (
                      <span className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-pink-600 text-sm font-bold text-white">
                        {posicao + 1}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {d.formato === 'reel' && (
        <section>
          <h2 className="text-lg font-semibold text-gray-900">Capa do reel (opcional)</h2>
          <p className="text-base text-gray-600">Sem capa, o Instagram usa o primeiro quadro do vídeo.</p>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => mudar({ capaMidiaId: null })}
              className={`h-20 w-16 shrink-0 rounded-xl text-sm text-gray-600 ring-1 ${d.capaMidiaId === null ? 'ring-4 ring-pink-500' : 'ring-pink-100'}`}
            >
              Sem capa
            </button>
            {fotos.map((f) => (
              <button
                key={f.id}
                aria-label="Usar como capa"
                aria-pressed={d.capaMidiaId === f.id}
                onClick={() => mudar({ capaMidiaId: f.id })}
                className={`block h-20 w-16 shrink-0 overflow-hidden rounded-xl ${d.capaMidiaId === f.id ? 'ring-4 ring-pink-500' : ''}`}
              >
                <Miniatura item={f} />
              </button>
            ))}
          </div>
        </section>
      )}

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Legenda</span>
        <textarea value={d.legenda} onChange={(e) => mudar({ legenda: e.target.value })} rows={10} maxLength={2200} className={`${campo} leading-relaxed`} />
        <span className="mt-1 block text-right text-sm text-gray-500">{d.legenda.length}/2200</span>
      </label>

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Data e hora</span>
        <span className="block text-base text-gray-600">Vazio: sai assim que a Isa aprovar.</span>
        <input type="datetime-local" step={900} value={d.agendadoPara} onChange={(e) => mudar({ agendadoPara: e.target.value })} className={campo} />
      </label>

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Marcar no post</span>
        <span className="block text-base text-gray-600">Perfis separados por espaço. Só quem autorizou ser marcada.</span>
        <input value={marcacoesTexto} onChange={(e) => setMarcacoesTexto(e.target.value)} placeholder="@cliente" autoCapitalize="none" className={campo} />
      </label>

      {d.formato !== 'story' && temMarcacao && (
        <label className="flex min-h-12 cursor-pointer items-start gap-3">
          <input type="checkbox" checked={d.collab} onChange={(e) => mudar({ collab: e.target.checked })} className="mt-1 h-6 w-6 shrink-0 accent-pink-600" />
          <span className="text-base text-gray-700">
            Convidar como colaboradora: o post aparece também no perfil de quem foi marcada (até 3), depois que ela aceitar.
          </span>
        </label>
      )}

      <label className="block">
        <span className="text-lg font-semibold text-gray-900">Por que este post</span>
        <span className="block text-base text-gray-600">Aparece para a Isa na hora de aprovar.</span>
        <textarea value={d.motivo} onChange={(e) => mudar({ motivo: e.target.value })} rows={3} className={campo} />
      </label>

      {erro && (
        <p role="alert" className="rounded-2xl bg-pink-50 px-5 py-3 text-lg text-pink-900">
          {erro}
        </p>
      )}

      <div className="space-y-2">
        <button
          disabled={ocupado}
          onClick={() => salvar(true)}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-pink-600 px-6 text-lg font-semibold text-white active:bg-pink-700 disabled:opacity-60"
        >
          <Send className="h-5 w-5" aria-hidden="true" />
          {status === 'aguardando' ? 'Salvar (continua com a Isa)' : 'Enviar para a Isa aprovar'}
        </button>
        {status !== 'aguardando' && (
          <button
            disabled={ocupado}
            onClick={() => salvar(false)}
            className="min-h-14 w-full rounded-2xl bg-white px-6 text-lg font-semibold text-gray-800 ring-1 ring-gray-300 active:bg-gray-50 disabled:opacity-60"
          >
            Salvar sem enviar
          </button>
        )}
        {status === 'rascunho' && (
          <button
            disabled={ocupado}
            onClick={() => {
              if (!confirm('Apagar este rascunho? As fotos continuam na biblioteca.')) return
              comecar(async () => {
                const r = await excluirRascunho(id!)
                if ('erro' in r) return setErro(r.erro)
                router.push('/painel/instagram')
                router.refresh()
              })
            }}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-base text-gray-600 active:bg-gray-100"
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            Apagar rascunho
          </button>
        )}
      </div>
    </div>
  )
}
