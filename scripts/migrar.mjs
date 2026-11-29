// Aplica no banco as migrações da pasta drizzle/ que ainda não rodaram.
// Uso: npm run db:migrar
import { neon } from '@neondatabase/serverless'
import { drizzle } from 'drizzle-orm/neon-http'
import { migrate } from 'drizzle-orm/neon-http/migrator'

try {
  process.loadEnvFile('.env.local')
} catch {}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não configurada')
  process.exit(1)
}

await migrate(drizzle(neon(process.env.DATABASE_URL)), { migrationsFolder: './drizzle' })
console.log('Banco atualizado.')
