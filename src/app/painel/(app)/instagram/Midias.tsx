'use client'

import { useState } from 'react'
import type { MidiaDoPost } from '../../../../lib/posts'

// Fotos e vídeos lado a lado, deslizando como no Instagram
export default function Midias({ midias }: { midias: MidiaDoPost[] }) {
  const [indice, setIndice] = useState(0)
  if (midias.length === 0)
    return <p className="bg-amber-50 px-5 py-10 text-center text-base text-amber-900">Post sem foto ou vídeo</p>

  return (
    <div className="relative bg-gray-950">
      <div
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        onScroll={(e) => setIndice(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {midias.map((m, i) => (
          <div key={`${m.id}-${i}`} className="flex aspect-[4/5] w-full shrink-0 snap-center items-center justify-center">
            {m.tipo === 'foto' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.url} alt={`Foto ${i + 1} de ${midias.length}`} className="h-full w-full object-contain" />
            ) : (
              <video src={m.url} controls playsInline preload="metadata" className="h-full w-full object-contain" />
            )}
          </div>
        ))}
      </div>
      {midias.length > 1 && (
        <span className="absolute right-3 top-3 rounded-full bg-black/65 px-3 py-1 text-sm font-semibold text-white">
          {indice + 1}/{midias.length}
        </span>
      )}
    </div>
  )
}
