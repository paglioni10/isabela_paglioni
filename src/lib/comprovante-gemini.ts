// Lê a foto de um comprovante (cupom, nota, recibo de Pix) e tira valor, data,
// descrição e categoria. A foto vai para o Gemini; nada é gravado sem a Isa confirmar.

import { MODELOS_PADRAO } from './voz-gemini'

export type LeituraComprovante = { valor?: number; data?: string; descricao?: string; categoria?: string }

export async function lerComprovante(base64: string, categorias: string[], chave: string, hoje: string): Promise<LeituraComprovante> {
  const pedido = `Você lê comprovantes de gastos de uma personal organizer (cupom fiscal, nota, recibo de Pix, comprovante de estacionamento, app de transporte).
Responda só JSON: {"valor": número em reais do TOTAL pago, "data": "AAAA-MM-DD", "descricao": "o que foi pago, em poucas palavras, ex.: Estacionamento Estapark", "categoria": uma destas: ${categorias.join(' | ')}}.
Hoje é ${hoje}. Se não der para ler algum campo, deixe-o de fora. Estacionamento, combustível, Uber, 99, pedágio = Deslocamento. Caixas, cestos, organizadores, cabides = Materiais.`
  let ultimoErro: unknown
  for (const modelo of MODELOS_PADRAO) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: 'POST',
        signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'image/jpeg', data: base64 } }, { text: pedido }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0 },
        }),
      })
      if (!res.ok) throw new Error(`Gemini ${res.status}`)
      const json = await res.json()
      const texto = json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '{}'
      const d = JSON.parse(texto) as LeituraComprovante
      return {
        valor: typeof d.valor === 'number' && d.valor > 0 && d.valor < 100000 ? Math.round(d.valor * 100) / 100 : undefined,
        data: typeof d.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.data) && d.data <= hoje ? d.data : undefined,
        descricao: typeof d.descricao === 'string' ? d.descricao.trim().slice(0, 120) : undefined,
        categoria: typeof d.categoria === 'string' ? d.categoria : undefined,
      }
    } catch (err) {
      ultimoErro = err
    }
  }
  throw ultimoErro instanceof Error ? ultimoErro : new Error('Não deu para ler o comprovante.')
}
