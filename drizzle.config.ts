// Configuração do drizzle-kit (gera as migrações SQL do banco do painel).
// Uso: npm run db:gerar (depois de mudar src/db/schema.ts) e npm run db:migrar.
import { defineConfig } from 'drizzle-kit'

// O drizzle-kit roda fora do Next, então lê o .env.local por conta própria
try {
  process.loadEnvFile('.env.local')
} catch {}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url: process.env.DATABASE_URL! },
})
