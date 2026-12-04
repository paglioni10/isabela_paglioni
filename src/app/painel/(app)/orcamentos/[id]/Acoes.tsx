'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CalendarCheck, Download, Loader2, Pencil, Send, ThumbsDown, Undo2 } from 'lucide-react'
import { mudarSituacao, virarServico } from '../acoes'

type Props = {
  id: string
  numero: string
  status: string
  servicoId: string | null
  cliente: string
  telefone: string | null
}

/**
 * Enviar o PDF: no Android, o botão abre o "Compartilhar" com o arquivo já anexado,
 * e é só escolher o WhatsApp e a cliente. O PDF é baixado antes, para o
 * compartilhamento abrir na hora do toque.
 */
export default function AcoesOrcamento({ id, numero, status, servicoId, cliente, telefone }: Props) {
  const router = useRouter()
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [virando, setVirando] = useState(false)
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('08:00')
  const [ocupado, comecar] = useTransition()
  const primeiroNome = cliente.split(' ')[0]
  const nomeArquivo = `Orcamento-${numero}-${primeiroNome}.pdf`.normalize('NFD').replace(/[̀-ͯ]/g, '')
  const mensagem = `Oi, ${primeiroNome}! Segue o orçamento que combinamos. Qualquer dúvida, é só me chamar. 😊`

  useEffect(() => {
    let cancelado = false
    fetch(`/api/orcamentos/${id}/pdf`)
      .then((r) => (r.ok ? r.blob() : Promise.reject()))
      .then((b) => !cancelado && setArquivo(new File([b], nomeArquivo, { type: 'application/pdf' })))
      .catch(() => !cancelado && setErro('Não deu para preparar o PDF. Recarregue a página.'))
    return () => {
      cancelado = true
    }
  }, [id, nomeArquivo])

  async function enviar() {
    if (!arquivo) return
    setErro(null)
    try {
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], text: mensagem, title: `Orçamento ${numero}` })
      } else {
        // Sem compartilhamento de arquivo (computador): baixa o PDF e abre a conversa
        baixar()
        if (telefone) window.open(`https://wa.me/${telefone}?text=${encodeURIComponent(mensagem)}`, '_blank')
      }
      if (status === 'rascunho') comecar(async () => void (await mudarSituacao(id, 'enviado'), router.refresh()))
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setErro('Não deu para compartilhar. Tente baixar o PDF.')
    }
  }

  function baixar() {
    if (!arquivo) return
    const url = URL.createObjectURL(arquivo)
    const a = document.createElement('a')
    a.href = url
    a.download = nomeArquivo
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  const botao = 'flex min-h-14 items-center justify-center gap-2 rounded-2xl px-4 text-lg font-semibold disabled:opacity-50'

  return (
    <div className="space-y-3">
      <button onClick={enviar} disabled={!arquivo} className={`${botao} w-full bg-green-700 text-white active:bg-green-800`}>
        {arquivo ? <Send className="h-5 w-5" aria-hidden="true" /> : <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
        {arquivo ? 'Enviar no WhatsApp' : 'Preparando o PDF…'}
      </button>
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/painel/orcamentos/${id}/editar`} className={`${botao} bg-white text-gray-800 ring-1 ring-gray-300`}>
          <Pencil className="h-5 w-5" aria-hidden="true" />
          Editar
        </Link>
        <button onClick={baixar} disabled={!arquivo} className={`${botao} bg-white text-gray-800 ring-1 ring-gray-300`}>
          <Download className="h-5 w-5" aria-hidden="true" />
          Baixar PDF
        </button>
      </div>

      {status === 'virou_servico' && servicoId ? (
        <Link href={`/painel/agenda/${servicoId}`} className={`${botao} w-full bg-pink-50 text-pink-900`}>
          <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          Virou serviço: ver na agenda
        </Link>
      ) : virando ? (
        <div className="rounded-2xl bg-white p-4 ring-2 ring-pink-300">
          <p className="text-lg font-semibold text-gray-900">Quando vai ser?</p>
          <div className="mt-2 grid grid-cols-[1fr_8rem] gap-2">
            <input type="date" aria-label="Dia" value={dia} onChange={(e) => setDia(e.target.value)} className="rounded-2xl border border-pink-200 px-3 py-3 text-lg" />
            <input type="time" aria-label="Hora" step={900} value={hora} onChange={(e) => setHora(e.target.value)} className="rounded-2xl border border-pink-200 px-3 py-3 text-lg" />
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={() => setVirando(false)} className="min-h-12 flex-1 rounded-2xl text-base text-gray-600">
              Voltar
            </button>
            <button
              disabled={!dia || ocupado}
              onClick={() =>
                comecar(async () => {
                  const r = await virarServico(id, dia, hora)
                  if (!r.ok) return setErro(r.erro)
                  router.push(`/painel/agenda/${r.servicoId}`)
                })
              }
              className="min-h-12 flex-1 rounded-2xl bg-pink-600 text-base font-semibold text-white disabled:opacity-50"
            >
              Marcar na agenda
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setVirando(true)} className={`${botao} bg-pink-600 text-white`}>
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
            Fechou!
          </button>
          {status === 'nao_fechou' ? (
            <button
              disabled={ocupado}
              onClick={() => comecar(async () => void (await mudarSituacao(id, 'enviado'), router.refresh()))}
              className={`${botao} bg-white text-gray-700 ring-1 ring-gray-300`}
            >
              <Undo2 className="h-5 w-5" aria-hidden="true" />
              Reabrir
            </button>
          ) : (
            <button
              disabled={ocupado}
              onClick={() => comecar(async () => void (await mudarSituacao(id, 'nao_fechou'), router.refresh()))}
              className={`${botao} bg-white text-gray-700 ring-1 ring-gray-300`}
            >
              <ThumbsDown className="h-5 w-5" aria-hidden="true" />
              Não fechou
            </button>
          )}
        </div>
      )}
      {erro && (
        <p role="alert" className="text-base text-pink-800">
          {erro}
        </p>
      )}
    </div>
  )
}
