import {
  applyStockOps,
  cancelDraftGroup,
  confirmDraftGroup,
  findOrCreateCustomer,
  loadDraftView,
} from "@/server/ledger/service";
import { formatMoney } from "@/server/money";
import { deleteShopData, ownerChatIds } from "@/server/system/shops";
import type { TelegramCallbackQuery } from "@/server/telegram/types";
import { reply, saveState, type BotContext } from "./context";
import { ownerOrderKeyboard, type CallbackData } from "./keyboards";
import { handleOnboardingChoice } from "./onboarding";
import { describeEntry, renderDraftCard, summarizeEntry } from "./render";

export type CallbackOutcome = "ok" | "shop_deleted";

/**
 * Button presses. Every action re-checks who may press it: owners handle drafts,
 * stock, orders and deletion; customers only their own order cards.
 */
export async function handleCallback(
  ctx: BotContext,
  query: TelegramCallbackQuery,
  data: CallbackData,
): Promise<CallbackOutcome> {
  const answer = (text?: string) => ctx.deps.tg.answerCallback(query.id, text);
  const isOwner = ctx.user.role === "OWNER";
  const card = query.message;
  const editCard = async (text: string) => {
    if (card) await ctx.deps.tg.editMessage(BigInt(card.chat.id), card.message_id, text);
  };

  if (data.scope === "ob") {
    await answer();
    if (isOwner) await handleOnboardingChoice(ctx, data.action, data.arg);
    return "ok";
  }

  if (data.scope === "d" && isOwner) {
    const view = await loadDraftView(ctx.db, data.arg);
    if (!view || view.source === "CUSTOMER_ORDER") {
      await answer(ctx.t.alreadyHandled);
      return "ok";
    }
    if (data.action === "c") {
      const result = await confirmDraftGroup(ctx.db, data.arg, ctx.deps.now());
      if (result.status === "confirmed") {
        await answer();
        await editCard(ctx.t.recorded(summarizeEntry(result.view, ctx.t, ctx.currency)));
      } else if (result.status === "insufficient_stock") {
        await answer(ctx.t.stockWouldGoNegative(result.productName, String(result.available)));
      } else if (result.status === "payment_rejected") {
        const who = view.customerName ?? "";
        await answer(
          result.reason === "no_debt"
            ? ctx.t.paymentNoDebt(who)
            : ctx.t.paymentTooLarge(who, formatMoney(result.totalOwedMinor, ctx.currency)),
        );
      } else {
        await answer(ctx.t.alreadyHandled);
      }
      return "ok";
    }
    if (data.action === "x") {
      const cancelled = await cancelDraftGroup(ctx.db, data.arg, ctx.deps.now());
      await answer(cancelled ? undefined : ctx.t.alreadyHandled);
      if (cancelled) await editCard(ctx.t.cancelled);
      return "ok";
    }
    if (data.action === "e" && view.status === "draft" && card) {
      await answer();
      await saveState(ctx, {
        ...ctx.state,
        clarify: undefined,
        editing: { draftId: view.id, chatId: String(card.chat.id), messageId: card.message_id },
      });
      await reply(ctx, ctx.t.editPrompt);
      return "ok";
    }
    await answer(ctx.t.alreadyHandled);
    return "ok";
  }

  if (data.scope === "o" && isOwner) {
    const view = await loadDraftView(ctx.db, data.arg);
    if (!view || view.source !== "CUSTOMER_ORDER" || view.status !== "draft") {
      await answer(ctx.t.alreadyHandled);
      return "ok";
    }
    const customerUser = view.orderedByChatId
      ? await ctx.db.telegramUser.findFirst({
          where: { chatId: view.orderedByChatId, role: "CUSTOMER" },
        })
      : null;
    if (data.action === "a") {
      if (customerUser) {
        // Link the Telegram customer to a Customer record so reminders can reach them.
        const customer = await findOrCreateCustomer(ctx.db, customerUser.firstName ?? "Customer");
        await ctx.db.customer.update({
          where: { id: customer.id },
          data: { telegramChatId: customerUser.chatId },
        });
        await ctx.db.telegramUser.update({
          where: { id: customerUser.id },
          data: { customerId: customer.id },
        });
        await ctx.db.transaction.update({
          where: { id: view.id },
          data: { customerId: customer.id },
        });
      }
      const result = await confirmDraftGroup(ctx.db, view.id, ctx.deps.now());
      if (result.status !== "confirmed") {
        await answer(
          result.status === "insufficient_stock"
            ? ctx.t.stockWouldGoNegative(result.productName, String(result.available))
            : ctx.t.alreadyHandled,
        );
        return "ok";
      }
      await answer();
      await editCard(
        `${ctx.t.orderApproved}\n\n${describeEntry(result.view, ctx.t, ctx.currency).join("\n")}`,
      );
      if (view.orderedByChatId) {
        await ctx.deps.tg.sendMessage(
          view.orderedByChatId,
          ctx.t.orderApprovedToCustomer(ctx.shop.name ?? ""),
        );
      }
      return "ok";
    }
    if (data.action === "r") {
      await cancelDraftGroup(ctx.db, view.id, ctx.deps.now());
      await answer();
      await editCard(ctx.t.orderRejected);
      if (view.orderedByChatId) {
        await ctx.deps.tg.sendMessage(
          view.orderedByChatId,
          ctx.t.orderRejectedToCustomer(ctx.shop.name ?? ""),
        );
      }
      return "ok";
    }
  }

  if (data.scope === "oc" && !isOwner) {
    const view = await loadDraftView(ctx.db, data.arg);
    const mine = view && view.orderedByChatId === ctx.chatId && view.status === "draft";
    if (!view || !mine) {
      await answer(ctx.t.alreadyHandled);
      return "ok";
    }
    if (data.action === "x") {
      await cancelDraftGroup(ctx.db, view.id, ctx.deps.now());
      await answer();
      await editCard(ctx.t.cancelled);
      return "ok";
    }
    if (data.action === "s") {
      // draftMessageId marks the order as already sent to the owner.
      const claimed = await ctx.db.transaction.updateMany({
        where: { id: view.id, draftMessageId: null, confirmedAt: null, cancelledAt: null },
        data: { draftMessageId: 0 },
      });
      if (claimed.count === 0) {
        await answer(ctx.t.alreadyHandled);
        return "ok";
      }
      const text = `${ctx.t.ownerNewOrder(ctx.user.firstName ?? "Customer")}\n\n${renderDraftCard(view, ctx.t, ctx.currency)}`;
      for (const chatId of await ownerChatIds(ctx.shop.id)) {
        await ctx.deps.tg.sendMessage(chatId, text, ownerOrderKeyboard(ctx.t, view.id));
      }
      await answer();
      await editCard(ctx.t.orderSent);
      return "ok";
    }
  }

  if (data.scope === "st" && isOwner) {
    const pending = ctx.state.pendingStock;
    if (!pending || pending.nonce !== data.arg) {
      await answer(ctx.t.alreadyHandled);
      return "ok";
    }
    await saveState(ctx, { ...ctx.state, pendingStock: undefined });
    if (data.action === "c") {
      await applyStockOps(ctx.db, pending.ops);
      await answer();
      await editCard(
        ctx.t.recorded(
          pending.ops
            .map((op) => `${op.name} ${op.mode === "set" ? "=" : "+"}${op.quantity}`)
            .join(", "),
        ),
      );
    } else {
      await answer();
      await editCard(ctx.t.cancelled);
    }
    return "ok";
  }

  if (data.scope === "del" && isOwner) {
    const pending = ctx.state.pendingDelete;
    if (!pending || pending.nonce !== data.arg) {
      await answer(ctx.t.alreadyHandled);
      return "ok";
    }
    if (data.action === "y") {
      await answer();
      await deleteShopData(ctx.shop.id);
      await editCard(ctx.t.deleteDone);
      return "shop_deleted";
    }
    await saveState(ctx, { ...ctx.state, pendingDelete: undefined });
    await answer();
    await editCard(ctx.t.deleteKept);
    return "ok";
  }

  await answer(ctx.t.alreadyHandled);
  return "ok";
}
