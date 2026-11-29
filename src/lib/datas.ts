// Datas no horário de Brasília. Brasília está em UTC-3 o ano todo (sem horário
// de verão desde 2019), então a conversão é uma conta fixa, igual no servidor e no celular.

const FUSO = 'America/Sao_Paulo'
const TRES_HORAS = 3 * 60 * 60 * 1000

/** "2026-12-05" + "08:30" (Brasília) → Date */
export const dataSP = (dia: string, hora = '00:00') => new Date(`${dia}T${hora}:00-03:00`)

/** Date → { dia: "2026-12-05", hora: "08:30" } em Brasília */
export function partesSP(data: Date) {
  const iso = new Date(data.getTime() - TRES_HORAS).toISOString()
  return { dia: iso.slice(0, 10), hora: iso.slice(11, 16) }
}

/** Hoje em Brasília, "AAAA-MM-DD" */
export const hojeSP = () => partesSP(new Date()).dia

/** Soma dias a "AAAA-MM-DD" */
export function somarDias(dia: string, dias: number) {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

/** "2026-12-01" → "2027-01-01" (primeiro dia do mês seguinte) */
export function proximoMes(dia: string) {
  const [ano, mes] = dia.split('-').map(Number)
  return mes === 12 ? `${ano + 1}-01-01` : `${ano}-${String(mes + 1).padStart(2, '0')}-01`
}

/** Segunda-feira da semana de um dia */
export function inicioDaSemana(dia: string) {
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay() // 0 = domingo
  return somarDias(dia, semana === 0 ? -6 : 1 - semana)
}

/** "sexta, 5 de dezembro" */
export const diaPorExtenso = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' })

/** "05/12" */
export const diaCurto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

export const horaSP = (data: Date) => partesSP(data).hora

/** "sex., 05/12, 08:30" */
export const quandoSP = (data: Date) =>
  data.toLocaleString('pt-BR', { timeZone: FUSO, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Centavos → "R$ 1.800,00" */
export const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "1.800", "1800,50", "R$ 1.800,00" → centavos (ou null) */
export function paraCentavos(texto: string) {
  const limpo = texto.replace(/[R$\s]/g, '')
  if (!limpo) return null
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo.replace(/\.(?=\d{3}(\D|$))/g, '')
  const n = Number(normal)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null
}
