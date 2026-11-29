# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** women and families in Florianópolis and region who want their home organized — closets, kitchens, pantries, laundry, china cabinets, home offices. They usually arrive from Instagram or a referral, on a phone, deciding whether to trust someone with their private spaces.
- **Life-transition clients:** people expecting a baby (nursery and layette), newlyweds setting up a new home, and people moving (pre- and post-move).
- Secondary, not the focus of persuasion: inclusive organization clients and online consultancy clients from other cities.
- Site content is edited in code by Nicolas (her son). Isabela, non-technical, uses the private app at `/painel` (clients, schedule, photos, Instagram approval) on her Android phone.

## Product Purpose

A one-page site for Isabela Paglioni, a professional organizer (personal organizer). Its job is to turn a visitor into a WhatsApp conversation to book a service. Success = WhatsApp contacts started from the site.

## Positioning

- **Flagship service: moving (pre- and post-move organization).** Isabela also organizes the whole house; moving is the entry point, not the limit (confirmed 2026-11-21).
- **Lasting organization:** the goal is systems that are easy to maintain in daily life, not just a beautiful result on delivery day.
- **Proven results:** real project photos in the portfolio and video testimonials from real clients.
- Service is personal: Isabela herself serves and executes; contact goes straight to her WhatsApp.

## Operating Context

- Main conversion channel: WhatsApp (`wa.me/5548984863549`, with a pre-filled message). Secondary: Instagram `@isa.paglioniorganizer`, e-mail `isa.paglioni@hotmail.com`.
- Service area: Palhoça and Grande Florianópolis, plus online consultancy.
- Instagram: @isa.paglioniorganizer (2.192 followers, 251 posts as of 2026-11-21). Clients authorize the use of images of their homes.
- Visitors are mostly on mobile.
- Analytics: Microsoft Clarity.

## Capabilities and Constraints

- Next.js (App Router) + Tailwind + Framer Motion, deployed on Vercel (`www.isapaglioni.com.br`).
- Services, portfolio, testimonials, and tips live in code (`src/constants/conteudo.ts`); portfolio photos in `public/portfolio/`.
- Portfolio categories: Cozinha, Closet, Baby, Escritório, Mudança, Lavanderia, Cristaleira, Despensa.
- Services currently offered: Organização Residencial, Organização Baby, Recém-Casados, Pré e Pós-Mudança, Organização Inclusiva, Consultoria Online.
- Testimonials and tips are YouTube videos (mostly vertical Shorts).
- Site language: Brazilian Portuguese only.
- Undecided: pricing is not published; there is no booking system beyond WhatsApp.

## Brand Commitments

- Name: "Isa Paglioni" / Isabela Paglioni, "Personal Organizer".
- Tagline in use: "Organizando com propósito." Quote: "Organização é liberdade!"
- Voice: warm, first person, close and welcoming ("Terei o maior prazer…"), never corporate.

## Evidence on Hand

- Photos of Isabela: `public/foto_isa.jpg`, `public/foto_isa_1.jpg`.
- 15 real project photos (portfolio, `public/portfolio/`).
- Client video testimonials and tip videos on YouTube (links in `src/constants/conteudo.ts`).
- Methodology video: YouTube `AqojyTG500g`.
- Numbers confirmed by the owner (2026-09-23): "+100 projetos" and "5★ avaliação".
- Absences: no published prices, no written testimonials, no certifications or press mentions. Do not invent any of these.

## Product Principles

1. Every section leads to the WhatsApp conversation; nothing competes with it.
2. Show real proof (photos, videos, numbers) instead of promises.
3. Communicate lasting, easy-to-maintain organization, not just a beautiful result on delivery day.
4. Mobile first: most visitors arrive from Instagram on their phone.
5. Isabela must be able to update everything herself in the panel, without code.
