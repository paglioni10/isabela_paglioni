// Conexão com o banco do painel (Postgres na Neon, região São Paulo).
// O driver HTTP da Neon abre e fecha a conexão a cada consulta, o que combina
// com as funções da Vercel (não sobra conexão presa entre uma chamada e outra).
import 'server-only'
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from './schema'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL não configurada')

export const db = drizzle(neon(url), { schema, casing: 'snake_case' })
export { schema }
