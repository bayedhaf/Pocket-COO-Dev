# Decisions

Choices made where the brief was open or ambiguous. Each follows the rule "pick the
simplest option, record it, continue".

## Product

1. **Language and currency.** The brief left `[YOUR LANGUAGE]` and `[YOUR CURRENCY]` blank.
   MVP uses **English** and **ETB** (Ethiopian birr), based on the brief's example ("Abebe", "4,500").
   Languages live in `src/server/i18n/` (a typed catalog: a new language must supply every
   string). Currencies live in `src/server/money.ts` (ETB, USD and KES already defined).

## Platform

2. **Gemini Interactions API, not `generateContent`.** The current Gemini docs mark the
   Interactions API as GA and the recommended interface for new projects, and call
   `generateContent` legacy. All calls use `client.interactions.create` with `store: false`,
   so prompts containing customer data are not kept server-side for state management.
3. **Cache Components off.** `create-next-app` enabled `cacheComponents`. Every dashboard page
   reads the session cookie, so all of them would need Suspense boundaries for no gain.
   Plain request-time rendering is simpler.
4. **Prisma ORM 7 (stable), not 8 (release candidate).** Uses the `prisma-client` generator and
   the `@prisma/adapter-pg` driver adapter. `DATABASE_URL` is the pooled runtime URL; migrations
   use `DIRECT_URL` when set (pgbouncer-style poolers can't run migrations).
5. **Local Postgres via Docker Compose** on port 5433 (`pocket_dev` and `pocket_test` databases).
