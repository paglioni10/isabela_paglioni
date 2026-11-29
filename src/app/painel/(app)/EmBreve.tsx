// Tela provisória das seções que ainda vão ser construídas
export default function EmBreve({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <section>
      <h1 className="font-serif text-4xl font-bold text-gray-900">{titulo}</h1>
      <p className="mt-4 rounded-2xl bg-white px-5 py-4 text-lg text-gray-600 ring-1 ring-pink-100">{texto}</p>
    </section>
  )
}
