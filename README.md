# Pocket COO

An AI business manager that lives in Telegram. A shop owner sends text, voice notes or receipt
photos; the bot records sales, expenses, payments and stock as **drafts** with
**[Confirm] [Edit] [Cancel]** buttons, reminds customers who owe money, and sends a weekly
report. A web dashboard shows the data.

> “Sold 3 bags of cement to Abebe, he pays Friday”
> → _Customer: Abebe owes 4,500 Br, due Fri, Dec 4_ · [Confirm] [Edit] [Cancel]

MVP language: English. Default currency: ETB. See [docs/DECISIONS.md](docs/DECISIONS.md) for
every choice made where the brief was open.

## Stack

Next.js 16 (App Router, TypeScript) · PostgreSQL + Prisma 7 · Tailwind CSS 4 + shadcn/ui · zod ·
Vitest · Playwright · Google Gemini (`@google/genai`, Interactions API) · pnpm · GitHub Actions ·
Vercel.

## How it works

```
Telegram ──POST──▶ /api/telegram/webhook ── verify secret · dedupe update_id · rate limit
                         │ 200 immediately
                         └─ after(): processUpdate ─▶ AiProvider (Gemini) ─▶ zod-validated extraction
                                                   └▶ plan.ts (all maths in code) ─▶ draft + buttons
                                                   └▶ Confirm ─▶ ledger (stock, debts, payments)
Vercel Cron ─▶ /api/cron/reminders (daily) · /api/cron/weekly-report (Mondays)
Browser ─▶ /dashboard (magic link from /login in the bot)
```

- `src/server/ai/` – `AiProvider` interface, Gemini implementation, retries, daily cap, prompts in
  `prompts/`.
- `src/server/bot/` – Telegram conversation logic (framework-free, tested with fakes).
- `src/server/ledger/` – pure ledger maths (`ledger.ts`) and the DB side (`service.ts`).
- `src/server/db/scoped.ts` – `scopedDb(shopId)`: every query is filtered to one shop. An ESLint
  rule forbids the unscoped client outside `src/server/db` and `src/server/system`.
- `src/app/` – webhook, cron, health and export routes; the dashboard.

## Local setup

Requirements: Node 22.18+ (or 24), pnpm 10, Docker.

```bash
pnpm install
cp .env.example .env          # then fill in the values (see below)
docker compose up -d          # Postgres on localhost:5433 (pocket_dev + pocket_test)
pnpm db:deploy                # apply migrations
pnpm db:seed                  # optional demo shop
pnpm dev                      # http://localhost:3000
```

To talk to the bot locally, run `pnpm bot:poll` next to `pnpm dev`. It long-polls Telegram and
sends every update through the same webhook handler as production, so no public URL is needed.
Telegram refuses polling while a webhook is set, so use a separate dev bot (or
`pnpm telegram:webhook --delete`). To test the real webhook instead, run a tunnel (for example
`cloudflared tunnel --url http://localhost:3000`), put its URL in `APP_URL`, then
`pnpm telegram:webhook`.

## Environment variables

All are validated with zod at startup (`src/server/env.ts`); the app refuses to boot with a clear
list of what is wrong. Never commit `.env`.

| Variable                                 | Required | Purpose                                                                            |
| ---------------------------------------- | -------- | ---------------------------------------------------------------------------------- |
| `DATABASE_URL`                           | yes      | Postgres URL. On Vercel use the provider's **pooled** URL.                         |
| `DIRECT_URL`                             | prod     | Direct (non-pooled) URL for `prisma migrate deploy`. Falls back to `DATABASE_URL`. |
| `GEMINI_API_KEY`                         | yes      | From Google AI Studio.                                                             |
| `GEMINI_MODEL`                           | yes      | Model for extraction, receipts and voice (e.g. `gemini-4-hydrogen`).               |
| `GEMINI_MODEL_FAST`                      | no       | Cheaper model for short replies (e.g. `gemini-3.5-flash-lite`).                    |
| `TELEGRAM_BOT_TOKEN`                     | yes      | From @BotFather.                                                                   |
| `TELEGRAM_BOT_USERNAME`                  | no       | Bot username without `@` (login page link, customer links).                        |
| `TELEGRAM_WEBHOOK_SECRET`                | yes      | 16–256 chars of `A-Z a-z 0-9 _ -`. Telegram echoes it in a header.                 |
| `APP_URL`                                | yes      | Public base URL (login links, webhook URL).                                        |
| `SESSION_SECRET`                         | yes      | ≥32 random chars, signs dashboard cookies.                                         |
| `CRON_SECRET`                            | yes      | ≥16 random chars; Vercel Cron sends `Authorization: Bearer …`.                     |
| `DEFAULT_CURRENCY` / `DEFAULT_LANGUAGE`  | no       | New shops' defaults (`ETB` / `en`).                                                |
| `APP_TIMEZONE`                           | no       | IANA zone for business dates (default `Africa/Addis_Ababa`).                       |
| `AI_DAILY_CALL_CAP`                      | no       | Max Gemini calls per shop per day (spending cap, default 300).                     |
| `AI_TIMEOUT_MS`                          | no       | Per-attempt Gemini timeout (default 20000).                                        |
| `WEBHOOK_RATE_LIMIT_PER_MINUTE`          | no       | Per Telegram user (default 30).                                                    |
| `LOG_LEVEL`                              | no       | `debug` · `info` · `warn` · `error`.                                               |
| `ERROR_WEBHOOK_URL`                      | no       | Error monitoring hook: redacted JSON errors are POSTed here.                       |
| `ANALYTICS_ENABLED` / `ANALYTICS_DOMAIN` | no       | Cookie-free website analytics (Plausible-compatible), off by default.              |
| `ANALYTICS_SCRIPT_URL`                   | no       | Analytics script (defaults to Plausible's).                                        |
| `TEST_DATABASE_URL`                      | tests    | Database the tests wipe (must contain “test”).                                     |

Generate secrets with `openssl rand -hex 32`.

## Tests

```bash
pnpm typecheck && pnpm lint && pnpm format:check
pnpm test                 # unit tests (ledger, planner, parsing, AI provider with a mocked SDK…)
pnpm test:integration     # bot flows, webhook, jobs, authorization, log privacy (needs Postgres)
pnpm build && pnpm test:e2e   # Playwright against a production build on :3100
```

Integration and e2e tests use `TEST_DATABASE_URL` (default `localhost:5433/pocket_test`) and
refuse to run against a database whose URL does not contain “test”. They never call Telegram or
Gemini: fakes stand in.

Before the first e2e run: `pnpm exec playwright install chromium`. If that download is slow,
`PW_CHANNEL=chrome pnpm test:e2e` uses an installed Google Chrome instead.

## Evals (AI accuracy)

`evals/cases.json` has 48 sample messages with expected entries: owner text, customer messages,
prompt-injection attempts, voice-note transcripts and receipt images (rendered from text).

```bash
pnpm evals                       # needs GEMINI_API_KEY and GEMINI_MODEL in .env
pnpm evals --filter receipt      # subset
```

It prints accuracy per intent (intent correct, and all expected fields correct) and saves full
outputs to `evals/results/`. Each case is one Gemini call.

## Deploy (Vercel + managed Postgres)

1. Create a Postgres database with a pooled connection (Neon, Supabase, Vercel Postgres, …).
   You need two URLs: pooled (`DATABASE_URL`) and direct (`DIRECT_URL`).
2. Import the GitHub repo into Vercel. Build command: `pnpm build` (runs `prisma generate`).
3. Set every required environment variable in Vercel for **Preview** (staging) and **Production**,
   with a different bot token, webhook secret and database per environment.
4. Run migrations against each database (from your machine or a CI job):
   `DATABASE_URL=<direct url> pnpm db:deploy`
5. Deploy, then check `https://<your-app>/api/health` returns `{"status":"ok"}`.
6. Register the webhook: `pnpm telegram:webhook --env-file .env.production`
   (and `.env.staging` for the staging bot). `--info` shows the current state.
7. Cron jobs are declared in `vercel.json` (reminders daily 06:00 UTC, weekly report Mondays
   06:00 UTC). Vercel only runs crons on production deployments.

### Before sending real customer data

**Check Google's data-use terms for the Gemini API tier you use**
(https://aistudio.google.com/docs/terms and https://aistudio.google.com/docs/logs-policy).
On the **unpaid (free) tier**, Google may use prompts and responses to improve its products;
on the **paid tier** it does not, but logs requests for a limited time for abuse monitoring.
Users in the EEA, UK and Switzerland must be served via paid services only. Pocket COO sends
customer names, amounts, voice notes and receipt photos to Gemini, and sets `store: false` on
every request, but the tier's terms still apply.

See [docs/DEPLOY_CHECKLIST.md](docs/DEPLOY_CHECKLIST.md) for the full release checklist.

## Known limitations

- English only (the i18n catalog is ready for more languages); currencies ETB, USD and KES.
- Whole-number quantities only (no 2.5 kg).
- An update whose processing crashes after the webhook answered is reported but not retried.
- Credit sales need a due date; overpayments and credit notes are refused.
- Reminders reach a customer directly only if they have used the bot (an approved order);
  otherwise the owner gets a ready-to-forward message.
- Business dates use one app-wide timezone (`APP_TIMEZONE`), not one per shop.
- Vercel Hobby runs crons once a day and never retries them; both jobs are safe to re-run.
- AI accuracy depends on the model: run `pnpm evals` before go-live and after model changes.

## Public website

`/` is a static landing page (route group `src/app/(marketing)`) with a waitlist, plus `/privacy`
and `/terms`. All copy lives in the `site` block of `src/server/i18n/en.ts`. Before launch,
replace every `[PLACEHOLDER]` there: pricing, plan name, country rules, payment methods,
languages, contact email, and the privacy and terms text. Waitlist sign-ups are stored in the
`Waitlist` table. The pages are prerendered, so redeploy after changing `TELEGRAM_BOT_USERNAME`,
`APP_URL` or the analytics variables.

## Privacy and security

- Raw input (message text, transcripts, file ids) is stored only in `MessageLog`. Logs carry ids,
  counts and timings; keys like `text`, `name`, `phone`, `amount` are redacted and phone numbers
  are scrubbed (tested end to end).
- Every shop-owned table has `shopId`; all access goes through `scopedDb`. Tests prove shop A
  cannot read, change or create data in shop B, through the DB layer, the ledger, the dashboard
  and the CSV export.
- User text is untrusted: it is passed to Gemini inside tagged data blocks, the AI only extracts,
  code does all maths, customers can only ask prices and place orders, and nothing is saved
  without the Confirm button.
- “Delete my data”: `/deletemydata` in the bot or Settings → Delete my data removes the shop and
  everything that belongs to it.

# Pocket-COO-Dev
