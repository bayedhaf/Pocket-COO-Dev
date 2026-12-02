/**
 * Local development: run the bot without a public HTTPS webhook.
 *
 *   pnpm bot:poll
 *
 * Long-polls Telegram's getUpdates and passes each update through the same
 * handleWebhook() path as production (de-duplication, rate limit, processing).
 * Telegram refuses getUpdates while a webhook is set: remove it first with
 * `pnpm telegram:webhook --delete` (production bots should keep their webhook).
 */
import "dotenv/config";
import { z } from "zod";
import { getBotDeps } from "../src/server/bot/deps";
import { processUpdate } from "../src/server/bot/router";
import { getEnv } from "../src/server/env";
import { messages } from "../src/server/i18n";
import { TelegramApi } from "../src/server/telegram/api";
import { handleWebhook } from "../src/server/telegram/webhook";

const updatesSchema = z.array(z.object({ update_id: z.number().int() }).loose());
const webhookInfoSchema = z.object({ url: z.string() }).loose();

async function main() {
  const env = getEnv();
  const deps = getBotDeps();
  // Long-poll requests stay open for up to 25 s, so this client waits longer.
  const poller = new TelegramApi(env.TELEGRAM_BOT_TOKEN, 35_000);

  const info = webhookInfoSchema.parse(await poller.getWebhookInfo());
  if (info.url) {
    console.error(`A webhook is set (${info.url}). Remove it with: pnpm telegram:webhook --delete`);
    process.exit(1);
  }

  let running = true;
  process.on("SIGINT", () => {
    running = false;
    console.log("\nStopping after the current poll…");
  });

  console.log(`Polling as @${env.TELEGRAM_BOT_USERNAME ?? "your bot"}. Press Ctrl+C to stop.`);
  let offset = 0;
  while (running) {
    let updates: Array<{ update_id: number }>;
    try {
      updates = updatesSchema.parse(
        await poller.call("getUpdates", {
          offset,
          timeout: 25,
          allowed_updates: ["message", "callback_query"],
        }),
      );
    } catch (error) {
      console.error(
        "getUpdates failed, retrying in 5 s:",
        error instanceof Error ? error.message : error,
      );
      await new Promise((resolve) => setTimeout(resolve, 5_000));
      continue;
    }

    for (const update of updates) {
      offset = update.update_id + 1;
      const tasks: Array<Promise<void>> = [];
      await handleWebhook(
        new Request("http://localhost/poll", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-telegram-bot-api-secret-token": env.TELEGRAM_WEBHOOK_SECRET,
          },
          body: JSON.stringify(update),
        }),
        {
          secret: env.TELEGRAM_WEBHOOK_SECRET,
          rateLimitPerMinute: env.WEBHOOK_RATE_LIMIT_PER_MINUTE,
          now: deps.now,
          schedule: (task) => tasks.push(task()),
          process: (parsed) => processUpdate(parsed, deps),
          notifyRateLimited: async (chatId) => {
            await deps.tg.sendMessage(chatId, messages(env.DEFAULT_LANGUAGE).rateLimited);
          },
        },
      );
      // Finish each update before the next so a conversation stays in order.
      await Promise.all(tasks);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
