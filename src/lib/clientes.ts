// Utilidades de clientes: busca sem acento, telefone e WhatsApp.

/** "Ana Lúcia " → "ana lucia" (para buscar sem se preocupar com acento) */
export const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Telefone só com dígitos e DDI. Número brasileiro sem DDI (10 ou 11 dígitos)
 * ganha o 55. Devolve null se não parecer telefone.
 */
export function telefoneDigitos(entrada: string | null | undefined) {
  let d = (entrada ?? '').replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.length === 10 || d.length === 11) d = `55${d}`
  return d.length >= 10 && d.length <= 15 ? d : null
}

/** 5548999998888 → (48) 99999-8888 */
export function formatarTelefone(digitos: string | null) {
  if (!digitos) return ''
  const m = digitos.match(/^55(\d{2})(\d{4,5})(\d{4})$/)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${digitos}`
}

/** Link que abre a conversa no WhatsApp, com a mensagem já escrita (ela só toca em enviar) */
export const linkWhatsApp = (digitos: string, mensagem?: string) =>
  `https://wa.me/${digitos}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`

export const NOMES_ORIGEM: Record<string, string> = {
  indicacao: 'Indicação',
  instagram: 'Instagram',
  google: 'Google',
  site: 'Site',
  whatsapp: 'WhatsApp',
  outro: 'Outro',
}

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
