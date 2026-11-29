import { Navigation } from 'lucide-react'

// Botões para abrir o endereço no Waze ou no Google Maps, já com a rota
export default function Ir({ endereco }: { endereco: string }) {
  const destino = encodeURIComponent(endereco)
  const botao =
    'flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-lg font-semibold text-gray-800 ring-1 ring-gray-300 active:bg-gray-50'
  return (
    <div className="grid grid-cols-2 gap-2">
      <a href={`https://waze.com/ul?q=${destino}&navigate=yes`} target="_blank" rel="noreferrer" className={botao}>
        <Navigation className="h-5 w-5 text-sky-600" aria-hidden="true" />
        Waze
      </a>
      <a href={`https://www.google.com/maps/dir/?api=1&destination=${destino}`} target="_blank" rel="noreferrer" className={botao}>
        <Navigation className="h-5 w-5 text-green-700" aria-hidden="true" />
        Maps
      </a>
    </div>
  )
}
