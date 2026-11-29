# Isa Paglioni · Personal Organizer

Site institucional e painel de gestão de **Isabela Paglioni**, personal organizer em Palhoça e Grande Florianópolis, especialista em organização de mudanças.

**Produção:** [www.isapaglioni.com.br](https://www.isapaglioni.com.br)

O projeto tem duas partes que compartilham o mesmo código e o mesmo deploy:

1. **Site público:** página inicial, páginas próprias por serviço e política de privacidade. O site existe para gerar conversas no WhatsApp.
2. **Painel da Isa** (`/painel`): app instalável no celular com clientes, agenda, fotos dos trabalhos, Instagram (aprovação e publicação automática) e métricas do site.

---

## Funcionalidades

### Site
- **Página inicial:** hero, serviços, seção de mudança (o carro-chefe), processo de trabalho, portfólio filtrado por cômodo, depoimentos e dicas em vídeo, perguntas frequentes e contato.
- **Páginas por serviço:** [`/mudanca`](https://www.isapaglioni.com.br/mudanca), [`/organizacao-residencial`](https://www.isapaglioni.com.br/organizacao-residencial) e [`/organizacao-baby`](https://www.isapaglioni.com.br/organizacao-baby).
- **Estático:** o conteúdo fica no código (`src/constants/`), e as páginas são geradas no deploy, sem consulta a cada visita.
- **Conversão:** todos os botões levam ao WhatsApp com uma mensagem pronta.
- **Contador próprio, sem cookies:** visitas e cliques no WhatsApp por dia, origem e botão.

### SEO e privacidade
- JSON-LD (`ProfessionalService`, `Service`, `FAQPage`, `BreadcrumbList`), `sitemap.xml`, `robots.txt`, URLs canônicas, imagens Open Graph e ícones.
- Aviso de cookies: o Microsoft Clarity só carrega com consentimento. Política em [`/privacidade`](https://www.isapaglioni.com.br/privacidade).

### Painel (`/painel`)
- **Login com Google**, só para os e-mails cadastrados, e depois **pela digital** (passkey). Clientes e valores em dinheiro pedem a digital de novo.
- **Hoje:** serviços do dia e da semana, aniversários (com parabéns pelo WhatsApp), posts para aprovar e o resumo do mês.
- **Clientes:** busca por nome, telefone ou bairro, ficha com histórico e periodicidade, sugestão de quando oferecer de novo e importação dos contatos do celular (`.vcf`, lido no próprio aparelho).
- **Agenda:** marcar, editar, finalizar e cancelar serviços. Ao finalizar, pede fotos e vídeos. Tem botões para ir pelo Waze ou Maps.
- **Voz:** no botão "+", a Isa fala ("marca a mudança da Carla quinta às 8") e confirma num cartão antes de salvar.
- **Fotos e vídeos:** reduzidos no celular, sem localização, enviados direto ao armazenamento e ligados ao serviço e à cliente (antes e depois). Também chegam pelo **Compartilhar** da galeria do Android.
- **Sem internet:** o app abre com a última versão das telas. Fotos e ações da agenda ficam guardadas no celular e sobem quando o sinal volta.
- **Instagram:** a equipe cria os posts, a Isa aprova pelo celular e o publicador posta no horário, pela API oficial da Meta.
- **Notificações (Web Push):** posts para aprovar, com horário de silêncio (nada das 21h às 8h nem no domingo). A equipe também recebe avisos de "publicado", "erro" e "pedido de ajuste".

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | [Next.js 16](https://nextjs.org/) (App Router, React 19), TypeScript |
| Estilo | Tailwind CSS e Framer Motion |
| Banco | Postgres na [Neon](https://neon.tech/) (São Paulo), com [Drizzle ORM](https://orm.drizzle.team/) |
| Arquivos | [Cloudflare R2](https://www.cloudflare.com/developer-platform/r2/), bucket privado com links que expiram |
| Login | Google (OAuth com PKCE) e passkeys ([SimpleWebAuthn](https://simplewebauthn.dev/)) |
| Voz | Reconhecimento de fala do Chrome e [Gemini API](https://ai.google.dev/) para entender o pedido |
| Instagram | [Instagram Graph API](https://developers.facebook.com/docs/instagram-platform/content-publishing) |
| Hospedagem | [Vercel](https://vercel.com/) |
| Agendamentos | [cron-job.org](https://cron-job.org/) a cada 15 min (publicador) e Vercel Cron diário (backup) |

---

## Estrutura

```
src/
├── app/
│   ├── page.tsx · [servico]/ · privacidade/     Site
│   ├── painel/                                  Painel (entrar, sem internet, compartilhar)
│   │   └── (app)/                               Telas com login: Hoje, agenda, clientes,
│   │                                            fotos, instagram, métricas, voz, tipos, conta
│   └── api/
│       ├── auth/ · passkey/                     Login (Google e digital)
│       ├── midias/                              Envio de fotos e vídeos ao R2
│       ├── instagram/publicar/                  Publicador automático
│       ├── metricas/                            Contador do site
│       ├── painel/push/                         Notificações
│       └── backup/                              Backup diário do banco
├── db/                                          Esquema (Drizzle) e conexão
├── lib/                                         Sessão, R2, Instagram, notificações, datas, voz…
├── components/ · constants/                     Site
drizzle/                                         Migrações SQL
scripts/                                         Migrar banco, cadastrar pessoa, backup, CORS do R2
public/painel-sw.js                              Service worker (notificações e uso sem internet)
public/portfolio/                                Fotos do portfólio do site
```

---

## Rodando localmente

**Pré-requisitos:** Node.js 22 ou mais recente.

```bash
npm install
npm run dev
```

Crie um `.env.local` na raiz:

```env
DATABASE_URL=                 # Postgres (Neon), conexão "pooled"

R2_ACCOUNT_ID=                # Cloudflare R2
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=painel-isa-midia

AUTH_GOOGLE_ID=               # Google Cloud → Clientes OAuth
AUTH_GOOGLE_SECRET=
AUTH_SECRET=                  # texto aleatório longo

CRON_SECRET=                  # senha do publicador e do backup
INSTAGRAM_USER_ID=
INSTAGRAM_ACCESS_TOKEN=       # token de usuário do sistema (Meta Business)

NEXT_PUBLIC_VAPID_PUBLIC_KEY= # npx web-push generate-vapid-keys
VAPID_PRIVATE_KEY=

GEMINI_API_KEY=               # Google AI Studio (voz)
```

- Site: <http://localhost:3000>
- Painel: <http://localhost:3000/painel>

> ⚠️ O banco do `.env.local` é o mesmo de produção. Dados de teste aparecem para a Isa: apague o que criar.

### Scripts

| Comando | O que faz |
|---|---|
| `npm run db:gerar` | Gera a migração depois de mudar `src/db/schema.ts` |
| `npm run db:migrar` | Aplica as migrações no banco |
| `npm run usuario -- <email> "<nome>" <dona\|equipe>` | Libera o acesso de alguém ao painel |
| `npm run backup:restaurar` | Lista, baixa (`--baixar`) ou restaura (`--gravar`) os backups diários |
| `npm run r2:cors` | Aplica a regra de CORS do bucket. Só funciona com um token que administre o bucket; o token do painel não tem essa permissão, então a regra foi aplicada no painel da Cloudflare (a mesma que está no script) |

---

## Deploy

O deploy é automático na Vercel a cada push na `main`. As variáveis acima ficam no projeto da Vercel (Production).

- **Publicador:** o cron-job.org chama `https://www.isapaglioni.com.br/api/instagram/publicar` a cada 15 minutos, com `Authorization: Bearer <CRON_SECRET>`.
- **Backup:** o Vercel Cron (`vercel.json`) chama `/api/backup` todo dia às 3h (Brasília). Guarda 30 dias em `backups/` no R2.

**Segurança:**
- Nenhum segredo vai para o repositório.
- O bucket é privado: o app e a Meta recebem links que expiram.
- A sessão guarda só o hash do token.
- Clientes e valores pedem a digital confirmada há pouco.

---

## Histórico

- **Novembro de 2026:** o painel saiu do Sanity e foi para um sistema próprio (Postgres, R2 e login com Google e digital). A cópia final do Sanity está em `backups/sanity-final-2026-11-30.ndjson.gz`, no R2.

## Autoria

Desenvolvido e mantido por **Nicolas Pietro Paglioni**. Conteúdo, fotos e marca pertencem a Isabela Paglioni. Todos os direitos reservados.
