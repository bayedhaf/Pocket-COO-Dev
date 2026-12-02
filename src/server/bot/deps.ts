import { GeminiProvider } from "@/server/ai/gemini";
import { getEnv } from "@/server/env";
import { TelegramApi } from "@/server/telegram/api";
import type { BotDeps } from "./context";

let cached: BotDeps | undefined;

/** Production dependencies built from validated environment variables. */
export function getBotDeps(): BotDeps {
  if (cached) return cached;
  const env = getEnv();
  cached = {
    tg: new TelegramApi(env.TELEGRAM_BOT_TOKEN),
    ai: new GeminiProvider({
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL,
      fastModel: env.GEMINI_MODEL_FAST,
      timeoutMs: env.AI_TIMEOUT_MS,
    }),
    now: () => new Date(),
    appUrl: env.APP_URL,
    botUsername: env.TELEGRAM_BOT_USERNAME,
    aiDailyCallCap: env.AI_DAILY_CALL_CAP,
    defaultCurrency: env.DEFAULT_CURRENCY,
    defaultLanguage: env.DEFAULT_LANGUAGE,
  };
  return cached;
}
