import type { Metadata, Viewport } from 'next'

// Permite instalar o painel como app no celular ("Adicionar à tela inicial")
export const metadata: Metadata = {
  title: 'Painel da Isa',
  manifest: '/painel/app.webmanifest',
  appleWebApp: { capable: true, title: 'Painel da Isa', statusBarStyle: 'default' },
  icons: { apple: '/painel/icon-maskable-512.png' },
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#FFF5F7',
  viewportFit: 'cover', // ocupa a tela toda no iPhone; as margens seguras ficam por conta do layout
  // O teclado diminui a área da tela (em vez de cobrir): o campo em foco continua visível
  interactiveWidget: 'resizes-content',
}

export default function PainelRaiz({ children }: { children: React.ReactNode }) {
  return children
}
