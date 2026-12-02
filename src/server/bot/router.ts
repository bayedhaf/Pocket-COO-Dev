import { withBudget } from "@/server/ai/budget";
import { scopedDb } from "@/server/db/scoped";
import { messages } from "@/server/i18n";
import { logger, reportError } from "@/server/logger";
import {
  createOwnerShop,
  findSender,
  joinShopAsCustomer,
  type Sender,
} from "@/server/system/identity";
import { markUpdateProcessed } from "@/server/system/updates";
import type { TelegramUpdate } from "@/server/telegram/types";
import { handleCallback } from "./callbacks";
import { buildContext, reply, type BotContext, type BotDeps } from "./context";
import { handleCustomerMessage } from "./customer";
import { parseCallback } from "./keyboards";
import { handleOnboardingMessage, startOnboarding } from "./onboarding";
import { handleOwnerMessage, parseCommand } from "./owner";

function contextFor(deps: BotDeps, sender: Sender): BotContext {
  const db = scopedDb(sender.shop.id);
  const cap = sender.shop.aiDailyCallCap ?? deps.aiDailyCallCap;
  return buildContext(deps, sender.shop, sender.user, db, withBudget(deps.ai, db, cap, deps.now));
}

/**
 * Handles one Telegram update end to end. Runs after the webhook has already answered
 * 200, so it must never throw: failures are reported and the user gets a friendly reply.
 */
export async function processUpdate(update: TelegramUpdate, deps: BotDeps): Promise<void> {
  let shopId: string | null = null;
  let chatId: number | null = null;
  let language = deps.defaultLanguage;
  try {
    if (update.callback_query) {
      const query = update.callback_query;
      chatId = query.message?.chat.id ?? null;
      const sender = await findSender(query.from.id);
      const data = parseCallback(query.data);
      if (!sender || !data) {
        await deps.tg.answerCallback(query.id);
        return;
      }
      shopId = sender.shop.id;
      language = sender.shop.language;
      const outcome = await handleCallback(contextFor(deps, sender), query, data);
      if (outcome === "shop_deleted") shopId = null;
      return;
    }

    const message = update.message;
    if (!message?.from || message.from.is_bot) return;
    // Pocket COO works in private chats only; group messages are ignored.
    if (message.chat.type !== "private") return;
    chatId = message.chat.id;
    const from = message.from;

    const command = message.text ? parseCommand(message.text) : null;
    let sender = await findSender(from.id);

    // Customer deep link: t.me/<bot>?start=shop_<code>
    if (command?.command === "start" && command.arg.startsWith("shop_")) {
      const joined = await joinShopAsCustomer(
        command.arg.slice(5),
        from.id,
        chatId,
        from.first_name,
      );
      if (!joined) {
        await deps.tg.sendMessage(chatId, messages(language).invalidShopLink);
        return;
      }
      sender = joined;
      if (joined.user.role === "CUSTOMER") {
        shopId = joined.shop.id;
        const ctx = contextFor(deps, joined);
        await reply(ctx, ctx.t.customerWelcome(joined.shop.name ?? ""));
        return;
      }
    }

    if (!sender) {
      const created = await createOwnerShop(from.id, chatId, from.first_name, {
        currency: deps.defaultCurrency,
        language: deps.defaultLanguage,
      });
      shopId = created.shop.id;
      await startOnboarding(contextFor(deps, created));
      return;
    }

    shopId = sender.shop.id;
    language = sender.shop.language;
    const ctx = contextFor(deps, sender);
    if (sender.user.role === "CUSTOMER") {
      await handleCustomerMessage(ctx, message);
    } else if (sender.shop.onboardingStep !== "DONE") {
      await handleOnboardingMessage(ctx, message);
    } else {
      await handleOwnerMessage(ctx, message, update.update_id);
    }
  } catch (error) {
    await reportError("process_update_failed", error, {
      updateId: update.update_id,
      shopId: shopId ?? undefined,
    });
    if (chatId !== null) {
      await deps.tg
        .sendMessage(chatId, messages(language).somethingWentWrong)
        .catch(() => undefined);
    }
  } finally {
    await markUpdateProcessed(update.update_id, shopId).catch((error: unknown) =>
      logger.warn("mark_processed_failed", {
        updateId: update.update_id,
        errorType: String(error),
      }),
    );
  }
}
