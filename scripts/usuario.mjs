// Cadastra (ou atualiza) quem pode entrar no painel.
// Uso: npm run usuario -- <email> "<nome>" <dona|equipe>
// Na primeira vez também cria a empresa da Isa.
import { neon } from '@neondatabase/serverless'

try {
  process.loadEnvFile('.env.local')
} catch {}

const [email, nome, papel] = process.argv.slice(2)
if (!email?.includes('@') || !nome || !['dona', 'equipe'].includes(papel)) {
  console.error('Uso: npm run usuario -- <email> "<nome>" <dona|equipe>')
  process.exit(1)
}

const sql = neon(process.env.DATABASE_URL)
let [empresa] = await sql.query('select id from empresas order by criado_em limit 1')
if (!empresa) {
  ;[empresa] = await sql.query("insert into empresas (nome) values ('Isa Paglioni Personal Organizer') returning id")
  console.log('Empresa criada.')
}

await sql.query(
  `insert into usuarios (empresa_id, email, nome, papel) values ($1, lower($2), $3, $4)
   on conflict (lower(email)) do update set nome = excluded.nome, papel = excluded.papel`,
  [empresa.id, email.trim(), nome, papel]
)
const [{ total }] = await sql.query('select count(*)::int as total from usuarios')
console.log(`${nome} (${papel}) pode entrar. Total de pessoas com acesso: ${total}.`)
