import type { Prisma, Shop, TelegramUser } from "@/generated/prisma/client";
import { AiBudgetExceededError, AiUnavailableError } from "@/server/ai/errors";
import type { AiProvider, ExtractContext } from "@/server/ai/schemas";
import { localDate, weekdayName } from "@/server/dates";
import type { ScopedDb } from "@/server/db/scoped";
import { messages, type Messages } from "@/server/i18n";
import { logger } from "@/server/logger";
import { isCurrency, type Currency } from "@/server/money";
import type { InlineKeyboard, TelegramSender } from "@/server/telegram/types";
import { parseState, type ConversationState } from "./state";

/** Everything the bot needs from the outside world; tests pass fakes. */
export interface BotDeps {
  tg: TelegramSender;
  /** Raw provider; the context wraps it with the shop's daily budget. */
  ai: AiProvider;
  now: () => Date;
  appUrl: string;
  botUsername: string | undefined;
  aiDailyCallCap: number;
  defaultCurrency: string;
  defaultLanguage: string;
}

export interface BotContext {
  deps: BotDeps;
  shop: Shop;
  user: TelegramUser;
  db: ScopedDb;
  ai: AiProvider;
  t: Messages;
  chatId: bigint;
  currency: Currency;
  today: string;
  state: ConversationState;
}

export function shopCurrency(shop: Shop): Currency {
  return isCurrency(shop.currency) ? shop.currency : "ETB";
}

export async function reply(ctx: BotContext, text: string, keyboard?: InlineKeyboard) {
  const messageId = await ctx.deps.tg.sendMessage(ctx.chatId, text, keyboard);
  await ctx.db.messageLog.create({
    data: {
      shopId: ctx.shop.id,
      direction: "OUT",
      kind: "reply",
      telegramUserId: ctx.user.telegramId,
    },
  });
  return messageId;
}

export async function saveState(ctx: BotContext, next: ConversationState): Promise<void> {
  ctx.state = next;
  await ctx.db.telegramUser.update({
    where: { id: ctx.user.id },
    data: { state: next as Prisma.InputJsonValue },
  });
}

export function extractContext(
  ctx: BotContext,
  known: { customers: string[]; products: string[] },
): ExtractContext {
  return {
    today: ctx.today,
    weekday: weekdayName(ctx.today),
    currency: ctx.currency,
    language: ctx.shop.language,
    role: ctx.user.role,
    knownCustomers: known.customers,
    knownProducts: known.products,
  };
}

/**
 * Runs an AI call and turns its failures into friendly replies.
 * Returns null when the user has already been told something went wrong.
 */
export async function runAi<T>(ctx: BotContext, call: () => Promise<T>): Promise<T | null> {
  try {
    return await call();
  } catch (error) {
    if (error instanceof AiBudgetExceededError) {
      logger.warn("ai_budget_exceeded", { shopId: ctx.shop.id });
      await reply(ctx, ctx.t.aiCapReached);
      return null;
    }
    if (error instanceof AiUnavailableError) {
      logger.warn("ai_unavailable", { shopId: ctx.shop.id, errorDetail: error.message });
      await reply(ctx, ctx.t.aiUnavailable);
      return null;
    }
    throw error;
  }
}

export function buildContext(
  deps: BotDeps,
  shop: Shop,
  user: TelegramUser,
  db: ScopedDb,
  ai: AiProvider,
): BotContext {
  return {
    deps,
    shop,
    user,
    db,
    ai,
    t: messages(shop.language),
    chatId: user.chatId,
    currency: shopCurrency(shop),
    today: localDate(deps.now()),
    state: parseState(user.state),
  };
}
