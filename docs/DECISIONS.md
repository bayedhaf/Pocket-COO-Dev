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

## Telegram bot

14. **Queueing = Next.js `after()`.** The webhook stores the update (de-duplicated by the unique
    `telegramUpdateId`), answers 200 and processes the update in `after()`, which Vercel keeps
    alive with `waitUntil` up to the route's `maxDuration`. No external queue. An update whose
    processing crashes is reported and the user gets a friendly message, but it is not retried.
15. **Private chats only.** Messages from groups and channels are ignored.
16. **Credit sale = sale with a due date.** If the owner says the customer will pay later but
    gives no date, the bot asks "When will they pay?". A part payment made at the time of sale
    is stored as a separate PAYMENT draft on the same card and confirmed together, so the
    schema needed no extra column.
17. **Payments must match a debt.** A payment for a customer with no open debt, or more than
    they owe, is refused with a short explanation (no negative balances, no credit notes).
18. **Stock cannot go negative.** A sale larger than the recorded stock is refused until stock
    is updated. Products not in the catalog are sold without stock tracking.
19. **Stock updates** ("received 20", "stock is 40") are not money entries, so they are not
    Transactions. They are shown with Confirm/Cancel and kept in conversation state until
    confirmed. Unknown product names create new products on confirm.
20. **Purchases restock.** An expense whose line items match catalog products adds that
    quantity to stock (e.g. a supplier receipt).
21. **Edit** = the next message (text or voice) replaces the draft; the old card is marked
    "replaced". This avoids a field-by-field editor in chat.
22. **Customers are created at draft time** (find-or-create by name) so the draft card can show
    the customer. A customer row with no confirmed entries has no effect on any total.
23. **Customer mode** uses deep links `t.me/<bot>?start=shop_<publicCode>` (owner gets the link
    with /customerlink). Customers can only ask prices and place orders at catalog prices; the
    customer taps "Send order", the owner approves or rejects, and the customer is notified.
    Approval links the Telegram customer to a Customer record so reminders reach them directly.
24. **Rate limit:** at most `WEBHOOK_RATE_LIMIT_PER_MINUTE` updates per Telegram user per
    minute, counted from MessageLog (no Redis). The sender is told once.
25. **Timezone:** business dates use `APP_TIMEZONE` (default `Africa/Addis_Ababa`). The AI is
    given today's date and weekday and resolves "Friday" to a date; code validates the date
    (today..+1 year) before using it.

## AI layer

26. **Daily spending cap = calls per shop per day** (`AI_DAILY_CALL_CAP`, overridable per shop
    in Settings). Token counts are logged per call; `AiUsage` token columns are reserved for a
    future token-based cap.
27. **Retries:** up to 3 attempts per AI operation with exponential backoff on 408/429/5xx,
    timeouts, network errors and invalid model output (each attempt has `AI_TIMEOUT_MS`).
    `writeReply` gets one attempt because it always has a template fallback.
28. **AI-written replies are checked:** the weekly summary may be phrased by the AI, but it is only
    used if every computed number appears in it unchanged; otherwise the template is sent.
29. **Evals:** `evals/cases.json` holds 48 cases: 39 text messages (including customer-role and
    prompt-injection cases), 5 voice-note transcripts and 4 receipt images (3 receipts and one
    non-receipt). Voice cases test extraction from a transcript; no recordings of real people
    are committed. Receipts are rendered from text to PNG with `sharp` (already a Next.js
    dependency, added as a dev dependency at the same version) so `readReceipt` sees a real image.

## Jobs

30. **Cron times (UTC, Vercel Hobby allows daily jobs):** reminders every day at 06:00 UTC
    (09:00 in Addis Ababa), weekly report Mondays at 06:00 UTC covering the previous Monday–Sunday.
    Vercel does not retry failed cron runs, and both jobs are safe to run twice.
31. **Reminder rules:** a debt is reminded when due or overdue, at most `reminderMaxSends` times
    (default 3), at least `reminderIntervalDays` apart (default 3, minimum 1). Failed sends are
    logged as FAILED and retried on the next run. Customers on Telegram get the reminder
    directly; otherwise the owner gets it plus a ready-to-forward message (the bot can't message
    people who never opened it).

## Dashboard

32. **Login = magic link through the bot only.** `/login` in Telegram sends a one-time link
    (15 minutes, SHA-256 hash stored). The Telegram Login widget was not added: its docs have
    moved to a new OIDC flow, and the bot link covers the need with less setup. The link opens a
    page with a "Sign in" button and the token is used only on that POST, so link scanners
    can't burn it.
33. **Sessions** are an HMAC-signed cookie (`SESSION_SECRET`, 7 days, httpOnly, SameSite=Lax),
    checked against the database on every request so a deleted shop is signed out at once.
34. **Chart** is a small hand-written SVG component (no chart library), using two validated
    categorical colours, a legend, hover/focus tooltips and a table view.
35. **Mark paid** on the dashboard records a confirmed PAYMENT for the remaining balance, so the
    ledger and the debt stay consistent.
36. **Delete my data** is available from the bot (/deletemydata, with a confirm button) and from
    Settings (type DELETE).

## Testing and deployment

37. **E2E runs against a production build** (`pnpm start` on port 3100) with the test database and
    fake secrets; nothing talks to Telegram or Gemini. `PW_CHANNEL=chrome` optionally uses an
    installed Chrome locally; CI uses Playwright's bundled Chromium.
38. **Security headers** (frame denial, nosniff, no referrer, HSTS, permissions policy) are set for
    every route in `next.config.ts`. `no-referrer` also keeps the magic-link token out of
    Referer headers.
39. **Webhook registration** is a script (`pnpm telegram:webhook --env-file .env.<env>`) rather
    than a deploy hook, so it is never run by accident; it refuses non-HTTPS URLs.

## Findings from the first live Gemini run (2026-12-02)

40. **Request shape:** the stable `v1` Interactions API only accepts content parts inside a
    `user_input` step (`input: [{ type: "user_input", content: [...] }]`); bare `{ type: "text" }`
    parts are `v1beta`-only, even though the docs' examples use them.
41. **Slim response schema:** `gemini-3.5-flash-lite` rejected the full JSON schema ("too many
    states"). Length, range, item-count and pattern keywords are now stripped from the schema
    sent to Gemini; zod still enforces all of them on the response.
42. **Model:** `gemini-2.5-flash` is closed to new API users. Local `.env` uses
    `gemini-3.5-flash-lite` (stable) for both models; `gemini-4-hydrogen` returned
    "high demand" (503) during testing but is a valid choice for `GEMINI_MODEL`.
43. **Eval pacing:** the runner defaults to one request every 4.5 s to stay under free-tier
    requests-per-minute limits (`--concurrency` / `--delay` to go faster on paid tiers).
44. **Local bot without a tunnel:** `pnpm bot:poll` long-polls `getUpdates` and reuses
    `handleWebhook`, so local and production code paths are the same.

## Public website (added on request after the core phases)

45. **Scope:** one landing page at `/` (route group `(marketing)`), `/privacy`, `/terms` and a
    404 page, in the same Next.js app. The old `/` → `/dashboard` redirect was replaced; the
    header keeps a "Log in" button to the dashboard.
46. **Waitlist model is new, not restored** (there was none before). It is an additive migration
    (`add_waitlist`), made because the brief asked for the model explicitly. It is not
    shop-owned, so it lives in `src/server/system/waitlist.ts`.
47. **Waitlist protection:** zod validation (email or phone, normalised so duplicates match),
    a hidden honeypot field, and at most 5 sign-ups per IP per hour. Only a salted HMAC of the
    IP is stored. Country and language are free text, because no country or language list
    was given and none was to be invented.
48. **Language:** the brief's `[YOUR LANGUAGE]` was resolved to English earlier, so the site is
    English through the `site` block of the i18n catalog, in the deployment's
    `DEFAULT_LANGUAGE`. Another language = another catalog file (and a `[lang]` segment once
    there are two).
49. **`BOT_USERNAME`** in the brief is the existing `TELEGRAM_BOT_USERNAME` variable. Without it,
    "Open in Telegram" falls back to the waitlist.
50. **Static pages:** `/`, `/privacy`, `/terms`, sitemap, robots and the OG image are prerendered
    at build time, so they are fast, but `TELEGRAM_BOT_USERNAME`, `APP_URL` and the analytics
    variables are read at build time: redeploy after changing them.
51. **Analytics** are a cookie-free, Plausible-compatible script, off unless
    `ANALYTICS_ENABLED="true"` and `ANALYTICS_DOMAIN` is set, and only on public pages.
52. **No invented facts:** pricing, plan name, country rules, payment methods, extra languages,
    contact email, legal text and dates are `[PLACEHOLDERS]`. Currencies listed (ETB, USD, KES)
    are the ones the code supports. No statistics, testimonials or logos.
53. **Pricing has no checkout.** CTAs are "Open in Telegram" and "Join the waitlist"; payments
    stay manual.
54. **`pnpm typecheck` runs `next typegen` first**, because route types (`PageProps`,
    `LayoutProps`) live in `.next/types`, which a fresh CI checkout doesn't have.
