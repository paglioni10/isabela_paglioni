// Calculadora de preço do orçamento (só para a Isa; nada disto vai para o PDF).
// Parte da hora base de serviço da equipe e soma o deslocamento. Mostra também
// os custos (assistentes e deslocamento) e quanto deve sobrar.

export type EntradaCalculo = {
  dias: number
  horasPorDia: number
  /** Pessoas na equipe, contando a Isa */
  pessoas: number
  horaBaseCentavos: number
  diariaAssistenteCentavos: number | null
  /** Distância só de ida, em km */
  kmIda: number | null
  modo: 'carro' | 'uber'
  kmCarroCentavos: number
  kmUberCentavos: number
}

export type ResultadoCalculo = {
  horas: number
  trabalhoCentavos: number
  deslocamentoCentavos: number
  /** Arredondado para cima, de R$ 50 em R$ 50 */
  sugeridoCentavos: number
  assistentesCentavos: number | null
  custosCentavos: number
}

const ARREDONDAR = 5000

export function calcular(e: EntradaCalculo): ResultadoCalculo {
  const dias = Math.max(1, e.dias || 1)
  const horas = dias * Math.max(1, e.horasPorDia || 1)
  const trabalhoCentavos = horas * e.horaBaseCentavos
  // Ida e volta, todos os dias
  const custoKm = e.modo === 'uber' ? e.kmUberCentavos : e.kmCarroCentavos
  const deslocamentoCentavos = e.kmIda ? Math.round(e.kmIda * 2 * dias * custoKm) : 0
  const sugeridoCentavos = Math.ceil((trabalhoCentavos + deslocamentoCentavos) / ARREDONDAR) * ARREDONDAR
  const assistentes = Math.max(0, (e.pessoas || 1) - 1)
  const assistentesCentavos = e.diariaAssistenteCentavos !== null ? assistentes * dias * e.diariaAssistenteCentavos : null
  return {
    horas,
    trabalhoCentavos,
    deslocamentoCentavos,
    sugeridoCentavos,
    assistentesCentavos,
    custosCentavos: (assistentesCentavos ?? 0) + deslocamentoCentavos,
  }
}
