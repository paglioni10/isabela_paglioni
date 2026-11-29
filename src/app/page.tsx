import Hero from '../components/Hero'
import About from '../components/About'
import Services from '../components/Services'
import Process from '../components/Process'
import Portfolio from '../components/Portfolio'
import Testimonials from '../components/Testimonials'
import Tips from '../components/Tips'
import Contact from '../components/Contact'
import StructuredData from '../components/StructuredData'
import MoveService from '../components/MoveService'
import Faq from '../components/Faq'
import { SERVICOS } from '../constants/conteudo'

// Página estática: o conteúdo está no código (src/constants), então é gerada uma vez
// no deploy e servida pronta, sem consultar nada a cada visita.
export default function Home() {
  return (
    <>
      <StructuredData services={SERVICOS.map((s) => ({ title: s.titulo, description: s.descricao }))} />

      {/* 1. Introdução */}
      <Hero />

      {/* 2. Sobre a Isabela */}
      <About />

      {/* 3. Serviços */}
      <Services />

      {/* Carro-chefe: organização de mudança */}
      <MoveService />

      {/* 4. Processo de trabalho */}
      <Process />

      {/* 5. Portfólio */}
      <Portfolio />

      {/* 6. Depoimentos das clientes */}
      <Testimonials />

      {/* 7. Dicas de organização */}
      <Tips />

      {/* 8. Perguntas frequentes, contato e rodapé */}
      <Faq />

      <Contact />
    </>
  )
}
