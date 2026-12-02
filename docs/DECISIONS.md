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

## Data layer

6. **Extra tables beyond the brief:** `AiUsage` (daily Gemini call counter for the spending cap)
   and `LoginToken` (one-time dashboard login links; only a SHA-256 hash is stored). Both are
   required by features in the brief.
7. **Conversation state** (pending clarification, which draft is being edited, onboarding)
   lives in `TelegramUser.state` (JSON, validated with zod on read) and `Shop.onboardingStep`.
8. **Draft data on Transaction.** A draft is a Transaction with `confirmedAt = null`. It also
   stores `dueDate` (copied to the Debt on confirm) and the Telegram chat/message ids of the
   draft card so the buttons can edit it.
9. **Quantities are integers.** Stock and line-item quantities are whole units (bags, pieces).
   Fractional quantities (2.5 kg) are a known limitation.
10. **Money is `Int` minor units.** The largest single amount is 21,474,836.47 (Postgres int4);
    larger values are rejected by validation. Sums are computed in JS as safe integers.
11. **Payments are applied oldest-debt-first** to a customer's open debts. Debt balances are
    updated in the same database transaction as the confirmed payment.
12. **Shop isolation** is enforced by `scopedDb(shopId)`, a Prisma client extension that adds
    `shopId` to every filter and stamps it on every created row. An ESLint rule forbids
    importing the unscoped client outside `src/server/db` and `src/server/system`
    (cross-shop work: identifying the sender of a Telegram update, cron fan-out, login tokens).
13. **One shop per Telegram user.** A Telegram account is the owner of one shop or a customer
    of one shop at a time (opening another shop's customer link switches it).
