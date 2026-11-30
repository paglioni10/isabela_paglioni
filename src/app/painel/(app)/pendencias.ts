// Ações feitas sem internet (marcar ou editar serviço, finalizar, cancelar,
// lançar gasto). Ficam guardadas no celular (IndexedDB) e são enviadas sozinhas
// quando a internet volta, na ordem em que foram feitas.

import { abrir } from './fotos/fila'
import { cancelarServico, salvarServico, type DadosServico } from './agenda/acoes'
import { finalizarServico } from './agenda/finalizar'
import { lancarGasto, type DadosGasto } from './gastos/acoes'

export type Pendencia =
  | { id: string; criadoEm: number; resumo: string; erro?: string; tipo: 'salvarServico'; servicoId: string | null; novoId: string; dados: DadosServico }
  | { id: string; criadoEm: number; resumo: string; erro?: string; tipo: 'finalizar' | 'cancelar'; servicoId: string }
  | { id: string; criadoEm: number; resumo: string; erro?: string; tipo: 'lancarGasto'; novoId: string; dados: DadosGasto }

type NovaPendencia = Pendencia extends infer P ? (P extends Pendencia ? Omit<P, 'id' | 'criadoEm'> : never) : never

const LOJA = 'pendencias'

async function noBanco<T>(modo: IDBTransactionMode, fazer: (loja: IDBObjectStore) => IDBRequest<T>) {
  const db = await abrir()
  return new Promise<T>((ok, falha) => {
    const t = db.transaction(LOJA, modo)
    const pedido = fazer(t.objectStore(LOJA))
    t.oncomplete = () => {
      db.close()
      ok(pedido.result)
    }
    t.onerror = () => {
      db.close()
      falha(t.error)
    }
  })
}

export const listarPendencias = async () =>
  (await noBanco<Pendencia[]>('readonly', (l) => l.getAll() as IDBRequest<Pendencia[]>)).sort((a, b) => a.criadoEm - b.criadoEm)

export async function removerPendencia(id: string) {
  await noBanco('readwrite', (l) => l.delete(id))
  avisar()
}

/** Guarda uma ação para enviar depois */
export async function guardarPendencia(p: NovaPendencia) {
  await noBanco('readwrite', (l) => l.put({ ...p, id: crypto.randomUUID(), criadoEm: Date.now() }))
  avisar()
}

// Avisa as telas (contador de pendências) quando algo muda
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())
export function ouvirPendencias(f: () => void) {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}

/** Falha de rede (sem internet): diferente de erro do servidor */
export const ehFalhaDeRede = (err: unknown) =>
  !navigator.onLine || (err instanceof TypeError && /fetch|network|Failed/i.test(err.message))

let rodando = false

/** Envia o que estiver guardado. Devolve quantas foram enviadas. */
export async function enviarPendencias() {
  if (rodando || !navigator.onLine) return 0
  rodando = true
  let enviadas = 0
  try {
    for (const p of await listarPendencias()) {
      if (p.erro) continue
      try {
        let r: { ok: boolean; erro?: string }
        if (p.tipo === 'salvarServico') r = await salvarServico(p.servicoId, p.dados, p.novoId)
        else if (p.tipo === 'lancarGasto') r = await lancarGasto(p.dados, p.novoId)
        else if (p.tipo === 'finalizar') r = await finalizarServico(p.servicoId)
        else r = await cancelarServico(p.servicoId)
        // Finalizar/cancelar que "falham" porque já foram feitos contam como feitos
        if (r.ok || p.tipo === 'finalizar' || p.tipo === 'cancelar') {
          await noBanco('readwrite', (l) => l.delete(p.id))
          enviadas++
        } else {
          await noBanco('readwrite', (l) => l.put({ ...p, erro: r.erro ?? 'Não deu certo.' }))
        }
      } catch (err) {
        if (ehFalhaDeRede(err)) break // a internet caiu de novo: tenta depois
        await noBanco('readwrite', (l) => l.put({ ...p, erro: 'Não deu certo ao enviar.' }))
      }
    }
  } finally {
    rodando = false
    avisar()
  }
  return enviadas
}
