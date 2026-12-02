import { timingSafeEqual } from "node:crypto";
import { logger } from "@/server/logger";
import {
  countRecentUpdates,
  markUpdateProcessed,
  recordInboundUpdate,
} from "@/server/system/updates";
import { updateSchema, type TelegramUpdate } from "./types";

export interface WebhookDeps {
  secret: string;
  rateLimitPerMinute: number;
  now: () => Date;
  /** Runs work after the response is sent (Next's `after`, backed by waitUntil on Vercel). */
  schedule: (task: () => Promise<void>) => void;
  process: (update: TelegramUpdate) => Promise<void>;
  notifyRateLimited: (chatId: number) => Promise<void>;
}

const OK = () => new Response("ok", { status: 200 });

export function secretMatches(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** What to store in MessageLog for an update (raw input stays only there). */
export function describeInbound(update: TelegramUpdate): {
  kind: string;
  telegramUserId: number | null;
  chatId: number | null;
  rawInput: string | null;
} {
  if (update.callback_query) {
    return {
      kind: "callback",
      telegramUserId: update.callback_query.from.id,
      chatId: update.callback_query.message?.chat.id ?? null,
      rawInput: update.callback_query.data ?? null,
    };
  }
  const message = update.message;
  if (!message) return { kind: "other", telegramUserId: null, chatId: null, rawInput: null };
  const base = { telegramUserId: message.from?.id ?? null, chatId: message.chat.id };
  if (message.text !== undefined) {
    return {
      ...base,
      kind: message.text.startsWith("/") ? "command" : "text",
      rawInput: message.text,
    };
  }
  if (message.voice)
    return { ...base, kind: "voice", rawInput: `[voice] ${message.voice.file_id}` };
  if (message.photo) {
    return { ...base, kind: "photo", rawInput: `[photo] ${message.caption ?? ""}`.trim() };
  }
  return { ...base, kind: "other", rawInput: null };
}

/**
 * Telegram webhook: verify the secret header, de-duplicate by update_id, rate limit
 * per sender, queue processing and answer 200 immediately. Telegram retries anything
 * that isn't 2xx, so only a wrong secret gets a non-200 response.
 */
export async function handleWebhook(request: Request, deps: WebhookDeps): Promise<Response> {
  if (!secretMatches(request.headers.get("x-telegram-bot-api-secret-token"), deps.secret)) {
    logger.warn("webhook_bad_secret");
    return new Response("unauthorized", { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logger.warn("webhook_invalid_json");
    return OK();
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    logger.warn("webhook_invalid_update");
    return OK();
  }
  const update = parsed.data;
  const inbound = describeInbound(update);

  const fresh = await recordInboundUpdate({ updateId: update.update_id, ...inbound });
  if (!fresh) {
    logger.info("webhook_duplicate", { updateId: update.update_id });
    return OK();
  }

  if (inbound.telegramUserId !== null) {
    const since = new Date(deps.now().getTime() - 60_000);
    const recent = await countRecentUpdates(inbound.telegramUserId, since);
    if (recent > deps.rateLimitPerMinute) {
      logger.warn("webhook_rate_limited", { updateId: update.update_id });
      await markUpdateProcessed(update.update_id, null);
      const chatId = inbound.chatId;
      if (recent === deps.rateLimitPerMinute + 1 && chatId !== null) {
        deps.schedule(() => deps.notifyRateLimited(chatId));
      }
      return OK();
    }
  }

  logger.info("webhook_queued", { updateId: update.update_id, kind: inbound.kind });
  deps.schedule(() => deps.process(update));
  return OK();
}
