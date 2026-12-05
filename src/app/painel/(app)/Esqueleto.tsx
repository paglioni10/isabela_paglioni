// Aparece no mesmo instante do toque, enquanto a tela de verdade carrega.
// Sem isso, a tela ficava parada até o servidor responder (cara de site, não de app).
export default function Esqueleto() {
  return (
    <div role="status" aria-label="Carregando" className="animate-pulse">
      <div className="h-10 w-2/3 rounded-xl bg-pink-100/70" />
      <div className="mt-3 h-5 w-1/2 rounded-lg bg-pink-100/50" />
      <div className="mt-7 space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl bg-white px-5 py-4 ring-1 ring-pink-100">
            <div className="h-5 w-3/5 rounded-lg bg-pink-100/70" />
            <div className="mt-2 h-4 w-2/5 rounded-lg bg-pink-100/50" />
          </div>
        ))}
      </div>
    </div>
  )
}
