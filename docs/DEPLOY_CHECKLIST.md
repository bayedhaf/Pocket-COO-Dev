# Deploy checklist

Work through this once for **staging** (Vercel Preview + staging bot + staging database), then
again for **production**. Production needs explicit sign-off before the first deploy.

## Accounts and keys (manual)

- [ ] Create the bot with @BotFather (`/newbot`). Save the token. Create a second bot for staging.
- [ ] Optional: in BotFather set the bot description and commands
      (`help`, `login`, `cancel`, `customerlink`, `deletemydata`).
- [ ] Create a Gemini API key in Google AI Studio. **Read the data-use terms for your tier**
      (https://aistudio.google.com/docs/terms). Use a paid (billing-enabled) project before
      sending real customer data.
- [ ] Pick model ids from https://aistudio.google.com/docs/models for `GEMINI_MODEL` and
      `GEMINI_MODEL_FAST`.
- [ ] Create a managed Postgres database (pooled + direct URLs) per environment.
- [ ] Create a Vercel project from the GitHub repository.

## Configuration

- [ ] Set all required variables from `.env.example` in Vercel (Preview and Production scopes).
      Use different `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `SESSION_SECRET`,
      `CRON_SECRET` and `DATABASE_URL` per environment.
- [ ] `APP_URL` = the environment's public HTTPS URL.
- [ ] Optional: `ERROR_WEBHOOK_URL` for error alerts.

## Release

- [ ] CI is green on `main` (format, lint, typecheck, unit, integration, build, e2e).
- [ ] `DATABASE_URL=<direct url> pnpm db:deploy` against the target database.
- [ ] Deploy on Vercel; `GET /api/health` returns `{"status":"ok","database":true}`.
- [ ] `pnpm telegram:webhook --env-file .env.<env>`; `--info` shows no `last_error_message`.
- [ ] Send `/start` to the bot, finish onboarding, record a sale, Confirm it, send `/login`
      and open the dashboard.
- [ ] Check Vercel → Cron Jobs lists `/api/cron/reminders` and `/api/cron/weekly-report`
      (production only).
- [ ] Run `pnpm evals` with the production model ids and review accuracy per intent.
