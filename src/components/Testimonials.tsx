import YouTubeVideo from './YouTubeVideo'
import { DEPOIMENTOS } from '../constants/conteudo'

export default function Testimonials() {
  const data = DEPOIMENTOS.map((d) => ({ clientName: d.titulo, videoUrl: d.youtube, quote: null as string | null }))

  return (
    <section id="depoimentos" className="py-24 bg-white">
      <div className="max-w-7xl mx-auto px-6">

        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-6xl font-serif font-bold text-gray-900 mb-6 leading-[1.1] text-balance">
            O que dizem as <span className="text-[#DB2777] italic">clientes.</span>
          </h2>

          <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Clientes contando, com as próprias palavras, como foi a experiência.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10 max-w-sm sm:max-w-none mx-auto">
          {data.map((item, index) => (
            <figure
              key={index}
              className="bg-white p-4 rounded-[36px] shadow-[0_2px_12px_rgba(219,39,119,0.06)] border border-pink-50"
            >
              <div className="relative aspect-[9/16] w-full rounded-[26px] overflow-hidden bg-gray-900">
                <YouTubeVideo url={item.videoUrl} title={`Depoimento de ${item.clientName}`} />
              </div>
              <figcaption className="text-center pt-5 pb-2 px-2">
                {item.quote && (
                  <blockquote className="text-gray-600 italic leading-relaxed mb-3">“{item.quote}”</blockquote>
                )}
                <span className="font-serif text-2xl text-gray-900 font-bold">{item.clientName}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
