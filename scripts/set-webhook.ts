/**
 * Registers the Telegram webhook for an environment.
 *
 *   pnpm telegram:webhook --env-file .env.staging      # staging bot + staging URL
 *   pnpm telegram:webhook --env-file .env.production   # production
 *   pnpm telegram:webhook --env-file .env.production --info    # show current webhook
 *   pnpm telegram:webhook --env-file .env.staging --delete     # remove it
 *
 * Reads TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and APP_URL from that file
 * (or the shell). Use a separate bot for staging so test messages never reach customers.
 */
import { config } from "dotenv";
import { TelegramApi } from "../src/server/telegram/api";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

async function main() {
  const envFile = arg("env-file");
  config(envFile ? { path: envFile, override: true } : {});
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const appUrl = arg("url") ?? process.env.APP_URL;
  if (!token || !secret || !appUrl) {
    console.error("Need TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET and APP_URL (use --env-file).");
    process.exit(1);
  }
  const api = new TelegramApi(token);

  if (flag("info")) {
    console.log(JSON.stringify(await api.getWebhookInfo(), null, 2));
    return;
  }
  if (flag("delete")) {
    await api.call("deleteWebhook", { drop_pending_updates: false });
    console.log("Webhook removed.");
    return;
  }

  const url = new URL("/api/telegram/webhook", appUrl);
  if (url.protocol !== "https:") {
    console.error(`Telegram requires HTTPS. Got ${url.origin}. For local testing use a tunnel.`);
    process.exit(1);
  }
  await api.setWebhook(url.toString(), secret);
  console.log(`Webhook set to ${url.toString()}`);
  console.log(JSON.stringify(await api.getWebhookInfo(), null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
