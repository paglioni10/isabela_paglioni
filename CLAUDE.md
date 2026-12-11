# Isa Paglioni: regras para quem trabalha neste repositório

Site e Painel da Isa Paglioni, personal organizer em Palhoça e na Grande Florianópolis.
O Nicolas (filho dela) mantém o código. A Isa usa só o painel, pelo celular.
Vale para qualquer sessão ou subagente, de qualquer modelo.

## Regras que não podem falhar

- **Commits e PRs sem autoria do Claude.** Nunca adicionar `Co-Authored-By: Claude`, "Generated with Claude Code" ou parecido. Um hook `commit-msg` recusa o commit se isso aparecer.
- **Push só com OK explícito do Nicolas nesta conversa.** O que vai para a `main` entra em produção na Vercel. Na dúvida, commit local e pergunta.
- **Instagram:** nada é publicado de verdade sem OK explícito. Não trocar a foto de perfil.
- **Texto da Isa** (site, legendas, posts, títulos de reel): "organizar", "organizada", "organização"; **nunca** "arrumar", "arrumada", "arrumação". A fala dela transcrita em legenda fica como ela falou.
- **Segredos:** nunca colar, imprimir nem commitar chaves, tokens ou `.env`. Dados pessoais de clientes não saem do banco nem do computador.
- **Vídeos brutos** (`~/Videos/isa/brutos`) nunca são alterados nem sobrescritos. Vídeo da casa de cliente só é postado com autorização dela.
- **Fase 5 (busca de clientes / LeadFinder):** não começar sem ordem do Nicolas.

## Como trabalhar aqui

- Português do Brasil em textos, commits e respostas. Mensagens de commit no formato `área: o que mudou` (ex.: `painel: ...`, `produtora: ...`, `métricas: ...`).
- Mudança pequena e verificada antes de dizer que terminou. Se não deu para testar, dizer isso.
- Não mexer em `next-env.d.ts` (gerado pelo Next).

## Mapa do projeto

- **Stack:** Next.js 16 + React 19, Tailwind, Drizzle com Postgres (Neon), arquivos no Cloudflare R2. Deploy na Vercel a partir da `main`.
- `src/app/`: site público (`page.tsx`, `[servico]/`, `privacidade/`), painel (`painel/`) e APIs (`api/`).
- `src/constants/`: conteúdo do site (textos, serviços, FAQ). Mudança de texto é aqui.
- `src/db/`: esquema do banco (Drizzle). Migrações em `drizzle/`, aplicadas com `npm run db:migrar`.
- `scripts/`: utilitários (migração, usuário do painel, CORS do R2, restaurar backup).
- `vercel.json`: crons diários (backup e coleta de métricas).
- `tools/produtora/`: Python, fora do deploy.
  - `gerar.py` e `pecas.py`: peças de Instagram (imagens) a partir de `tokens.json`.
  - `reel.py`: reel a partir de um vídeo bruto (Whisper + Concat). Ver `tools/produtora/README.md`.
- `README.md`: funcionalidades e stack completos. `PRODUCT.md`: público e tom da marca.

## Comandos

- `npm run dev`: site e painel em localhost.
- `npm run build`: confere tipos e build antes de subir.
- `python tools/produtora/reel.py analisar|cortar|montar ...`: fluxo do reel.
