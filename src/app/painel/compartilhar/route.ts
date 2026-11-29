// Normalmente o service worker do app recebe o que foi compartilhado pela galeria
// (ver public/painel-sw.js). Este endereço só é chamado se o app ainda não tinha
// o service worker ativo: aí os arquivos se perdem e a pessoa é avisada.
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  return NextResponse.redirect(new URL('/painel/fotos?compartilhados=erro', request.url), { status: 303 })
}
