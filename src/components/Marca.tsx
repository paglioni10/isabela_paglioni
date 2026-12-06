// Marca da Isa Paglioni em SVG, a partir dos traçados de src/lib/marca.ts.
// Decorativa (aria-hidden): quem usa deixa o nome em texto ao lado ou no aria-label.
import { HORIZONTAL, MARCA_CORES, SIMBOLO, SIMBOLO_VIEWBOX } from '../lib/marca'

export function Simbolo({ className, cor = MARCA_CORES.rosa }: { className?: string; cor?: string }) {
  return (
    <svg viewBox={SIMBOLO_VIEWBOX} className={className} aria-hidden="true" focusable="false">
      <path fill={cor} d={SIMBOLO} />
    </svg>
  )
}

export function AssinaturaHorizontal({ className }: { className?: string }) {
  const cores = { simbolo: MARCA_CORES.rosa, nome: MARCA_CORES.tinta, lema: MARCA_CORES.rosaEscuro }
  return (
    <svg viewBox={HORIZONTAL.viewBox} className={className} aria-hidden="true" focusable="false">
      {HORIZONTAL.partes.map((p, i) => (
        <path key={i} fill={cores[p.cor]} transform={p.transform} d={p.d} />
      ))}
    </svg>
  )
}
