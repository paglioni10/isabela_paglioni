// Calculadora de preço do orçamento (só para a Isa; nada disto vai para o PDF).
// O preço soma:
//  - as horas da Isa × a hora base dela (valor individual);
//  - a diária de cada assistente, mais o deslocamento dela;
//  - o deslocamento da Isa (ida e volta, todos os dias).
// "Sobra" é o valor fechado menos o que ela paga (assistentes e deslocamentos).

export type EntradaCalculo = {
  dias: number
  horasPorDia: number
  /** Pessoas na equipe, contando a Isa */
  pessoas: number
  horaBaseCentavos: number
  diariaAssistenteCentavos: number | null
  /** Deslocamento de cada assistente por dia (ida e volta), em centavos */
  deslAssistenteCentavos: number
  /** Distância só de ida, em km */
  kmIda: number | null
  modo: 'carro' | 'uber'
  kmCarroCentavos: number
  kmUberCentavos: number
}

export type ResultadoCalculo = {
  horas: number
  assistentes: number
  /** Horas da Isa × hora base */
  trabalhoCentavos: number
  /** Diárias + deslocamento das assistentes (null se falta a diária e há assistente) */
  assistentesCentavos: number | null
  deslocamentoCentavos: number
  /** Arredondado para cima, de R$ 50 em R$ 50 */
  sugeridoCentavos: number
  custosCentavos: number
}

const ARREDONDAR = 5000

export function calcular(e: EntradaCalculo): ResultadoCalculo {
  const dias = Math.max(1, e.dias || 1)
  const horas = dias * Math.max(1, e.horasPorDia || 1)
  const trabalhoCentavos = horas * e.horaBaseCentavos
  const assistentes = Math.max(0, (e.pessoas || 1) - 1)
  const assistentesCentavos =
    assistentes === 0
      ? 0
      : e.diariaAssistenteCentavos !== null
        ? assistentes * dias * (e.diariaAssistenteCentavos + (e.deslAssistenteCentavos || 0))
        : null
  const custoKm = e.modo === 'uber' ? e.kmUberCentavos : e.kmCarroCentavos
  const deslocamentoCentavos = e.kmIda ? Math.round(e.kmIda * 2 * dias * custoKm) : 0
  const sugeridoCentavos = Math.ceil((trabalhoCentavos + (assistentesCentavos ?? 0) + deslocamentoCentavos) / ARREDONDAR) * ARREDONDAR
  return {
    horas,
    assistentes,
    trabalhoCentavos,
    assistentesCentavos,
    deslocamentoCentavos,
    sugeridoCentavos,
    custosCentavos: (assistentesCentavos ?? 0) + deslocamentoCentavos,
  }
}
