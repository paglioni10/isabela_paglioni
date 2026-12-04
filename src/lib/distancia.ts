// Distância de carro entre a casa da Isa e o endereço da cliente, por serviços
// gratuitos: ViaCEP (CEP → endereço), OpenStreetMap/Nominatim (endereço →
// coordenadas) e OSRM (rota de carro). Uso baixo (alguns orçamentos por semana),
// dentro das regras de uso desses serviços.
import 'server-only'

const UA = { 'User-Agent': 'PainelIsa/1.0 (agenda de servicos)' }
export type Coordenadas = {
  lat: string
  lon: string
  precisao: 'rua' | 'bairro' | 'cidade'
  /** Como o mapa entendeu o lugar (rua, bairro, cidade), para ela conferir */
  nome?: string
}

type Endereco = Partial<Record<'road' | 'suburb' | 'neighbourhood' | 'quarter' | 'city_district' | 'city' | 'town' | 'village' | 'municipality', string>>

/** "Rua X, Barreiros, São José" a partir do endereço que o mapa devolve */
function nomeCurto(a: Endereco | undefined, completo: string) {
  if (!a) return completo.split(',').slice(0, 3).join(',').trim()
  const bairro = a.suburb || a.neighbourhood || a.quarter || a.city_district
  const cidade = a.city || a.town || a.village || a.municipality
  return [a.road, bairro, cidade].filter(Boolean).join(', ') || completo.split(',').slice(0, 3).join(',').trim()
}

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

async function nominatim(q: string) {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: 'json', limit: '1', countrycodes: 'br', addressdetails: '1', q })}`, {
    headers: UA,
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) return null
  const [r] = (await res.json()) as { lat: string; lon: string; display_name: string; address?: Endereco }[]
  return r ? { lat: r.lat, lon: r.lon, nome: nomeCurto(r.address, r.display_name) } : null
}

/** Tenta do mais preciso para o menos preciso: rua, depois bairro, depois cidade */
async function buscarEmOrdem(tentativas: { q: string; precisao: Coordenadas['precisao'] }[]): Promise<Coordenadas | null> {
  for (const [i, t] of tentativas.entries()) {
    if (!t.q.replace(/[,\s]/g, '')) continue
    if (i > 0) await esperar(1100) // Nominatim pede no máximo 1 pedido por segundo
    const r = await nominatim(t.q)
    if (r) return { ...r, precisao: t.precisao }
  }
  return null
}

export async function coordenadasDoCep(cep: string): Promise<Coordenadas | null> {
  const digitos = cep.replace(/\D/g, '')
  if (digitos.length !== 8) return null
  const res = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, { signal: AbortSignal.timeout(10000) })
  const c = (await res.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string }
  if (c.erro) return null
  const junta = (...p: (string | undefined)[]) => p.filter(Boolean).join(', ')
  return buscarEmOrdem([
    { q: junta(c.logradouro, c.bairro, c.localidade, c.uf), precisao: 'rua' },
    { q: junta(c.logradouro, c.localidade, c.uf), precisao: 'rua' },
    { q: junta(c.bairro, c.localidade, c.uf), precisao: 'bairro' },
    { q: junta(c.localidade, c.uf), precisao: 'cidade' },
  ])
}

/**
 * Bairro e cidade digitados na hora. Usa o Photon (também do OpenStreetMap), que
 * entende "Barreiros, São José" melhor que o Nominatim, puxando para a Grande
 * Florianópolis. Se não achar, tenta o Nominatim.
 */
export async function coordenadasDoTexto(texto: string): Promise<Coordenadas | null> {
  const t = texto.trim()
  if (!t) return null
  try {
    const res = await fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: t, limit: '5', lat: '-27.6', lon: '-48.65', lang: 'default' })}`, {
      headers: UA,
      signal: AbortSignal.timeout(10000),
    })
    if (res.ok) {
      type P = { name?: string; type?: string; district?: string; locality?: string; city?: string; state?: string }
      const { features } = (await res.json()) as { features: { geometry: { coordinates: [number, number] }; properties: P }[] }
      const f = features.find((x) => x.properties.state === 'Santa Catarina') ?? features[0]
      if (f) {
        const p = f.properties
        const lugarTipo = p.type === 'district' || p.type === 'locality' || p.type === 'city'
        const bairro = lugarTipo ? p.name : p.district || p.locality
        const nome = [bairro, p.city, p.state === 'Santa Catarina' ? 'SC' : p.state].filter(Boolean).join(', ')
        return { lat: String(f.geometry.coordinates[1]), lon: String(f.geometry.coordinates[0]), precisao: 'bairro', nome }
      }
    }
  } catch {
    // cai para o Nominatim
  }
  return buscarEmOrdem([
    { q: `${t}, SC`, precisao: 'bairro' },
    { q: `${t}, Palhoça, SC`, precisao: 'bairro' },
  ])
}

/** Endereço da ficha (rua e número, bairro, cidade). Sem cidade, assume a região da Isa. */
export async function coordenadasDoEndereco(endereco: string | null, bairro?: string | null, cidade?: string | null) {
  const regiao = cidade?.trim() || 'Palhoça'
  const junta = (...p: (string | null | undefined)[]) => p.filter((x) => x && x.trim()).join(', ')
  return buscarEmOrdem([
    { q: junta(endereco, bairro, regiao, 'SC'), precisao: 'rua' },
    { q: junta(bairro, regiao, 'SC'), precisao: 'bairro' },
    { q: junta(regiao, 'SC'), precisao: 'cidade' },
  ])
}

/** Distância e tempo de carro pela rota (só ida) */
export async function rota(de: Coordenadas, ate: Coordenadas) {
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${de.lon},${de.lat};${ate.lon},${ate.lat}?overview=false`, {
    headers: UA,
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) return null
  const r = (await res.json()) as { routes?: { distance: number; duration: number }[] }
  const melhor = r.routes?.[0]
  return melhor ? { km: Math.round(melhor.distance / 100) / 10, minutos: Math.round(melhor.duration / 60) } : null
}
