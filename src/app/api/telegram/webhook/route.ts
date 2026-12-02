import { after } from "next/server";
import { getBotDeps } from "@/server/bot/deps";
import { processUpdate } from "@/server/bot/router";
import { getEnv } from "@/server/env";
import { messages } from "@/server/i18n";
import { handleWebhook } from "@/server/telegram/webhook";

// Processing continues after the 200 response (via `after`), within this limit.
export const maxDuration = 120;

export async function POST(request: Request): Promise<Response> {
  const env = getEnv();
  const deps = getBotDeps();
  return handleWebhook(request, {
    secret: env.TELEGRAM_WEBHOOK_SECRET,
    rateLimitPerMinute: env.WEBHOOK_RATE_LIMIT_PER_MINUTE,
    now: deps.now,
    schedule: (task) => after(task),
    process: (update) => processUpdate(update, deps),
    notifyRateLimited: async (chatId) => {
      await deps.tg.sendMessage(chatId, messages(env.DEFAULT_LANGUAGE).rateLimited);
    },
  });
}
