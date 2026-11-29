'use client'

import { useState } from 'react'
import Image from 'next/image'
import { motion, AnimatePresence, MotionConfig } from 'framer-motion'
import { PORTFOLIO, altDaFoto } from '../constants/conteudo'

export default function Portfolio() {
  const [filter, setFilter] = useState('todos')

  const categories = ['todos', ...Array.from(new Set(PORTFOLIO.map((p) => p.categoria)))]

  // No "todos", agrupa por categoria para manter as fotos de cada cômodo juntas
  const filteredProjects = PORTFOLIO.filter((p) => filter === 'todos' || p.categoria === filter).sort((a, b) =>
    filter === 'todos' ? a.categoria.localeCompare(b.categoria) : 0
  )

  return (
    <MotionConfig reducedMotion="user">
    <section id="portfolio" className="py-24 bg-[#FFF5F7]">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-6xl font-serif font-bold text-gray-900 mb-6 leading-[1.1] text-balance">
            Transformações <span className="text-[#DB2777] italic">reais.</span>
          </h2>
          
          <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Fotos de ambientes que organizei. Filtre por cômodo para ver o que combina com a sua casa.
          </p>
        </div>

        {/* Botões de Filtro */}
        <div className="flex flex-wrap justify-center gap-2.5 mb-14" role="group" aria-label="Filtrar projetos por categoria">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              aria-pressed={filter === cat}
              className={`px-6 md:px-8 min-h-11 rounded-full border transition-colors duration-300 text-xs font-bold uppercase tracking-widest
                ${filter === cat 
                  ? 'bg-gray-900 text-white border-gray-900 shadow-[0_8px_20px_rgba(17,24,39,0.18)]' 
                  : 'bg-white text-gray-600 border-pink-100 hover:border-[#DB2777] hover:text-[#DB2777]'
                }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <motion.div 
          layout
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 min-h-[450px]"
        >
          <AnimatePresence mode='popLayout'>
            {filteredProjects.map((project) => (
              <motion.div 
                layout
                key={project.imagem}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ 
                  duration: 0.4,
                  layout: { duration: 0.4, ease: "easeInOut" } 
                }}
                className="group bg-white rounded-[32px] overflow-hidden shadow-[0_2px_12px_rgba(219,39,119,0.06)] hover:shadow-[0_18px_40px_rgba(219,39,119,0.12)] transition-shadow duration-500"
              >
                <div className="relative h-80 w-full overflow-hidden bg-gray-100">
                  <Image
                    src={project.imagem}
                    alt={altDaFoto(project.categoria)}
                    fill
                    sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>

                <div className="px-8 py-6 text-center">
                  <h3 className="text-2xl font-serif font-bold text-gray-900 group-hover:text-[#DB2777] transition-colors duration-300">
                    Organização {project.categoria}
                  </h3>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {filteredProjects.length === 0 && (
          <p className="text-center text-gray-600 mt-10">
            Nenhum projeto encontrado nesta categoria.
          </p>
        )}
      </div>
    </section>
    </MotionConfig>
  )
}