import type { Shop } from "@/generated/prisma/client";
import { shopCurrency } from "@/server/bot/context";
import { formatDay, keyFromDate, localDate } from "@/server/dates";
import { scopedDb } from "@/server/db/scoped";
import { messages } from "@/server/i18n";
import { shouldRemind } from "@/server/ledger/ledger";
import { logger, reportError } from "@/server/logger";
import { formatMoney } from "@/server/money";
import { activeShops, ownerChatIds } from "@/server/system/shops";
import type { TelegramSender } from "@/server/telegram/types";

export interface ReminderRunResult {
  shops: number;
  sent: number;
  failed: number;
}

/**
 * Daily job: polite reminders for debts that are due or overdue. Respects each shop's
 * re-send limit and interval. Goes to the customer when they use the bot, otherwise to
 * the owner as a ready-to-forward message. Safe to run twice a day (interval >= 1 day).
 */
export async function runReminders(tg: TelegramSender, now: Date): Promise<ReminderRunResult> {
  const today = localDate(now);
  const result: ReminderRunResult = { shops: 0, sent: 0, failed: 0 };
  for (const shop of await activeShops({ remindersOnly: true })) {
    result.shops += 1;
    try {
      const counts = await remindShop(shop, tg, now, today);
      result.sent += counts.sent;
      result.failed += counts.failed;
    } catch (error) {
      await reportError("reminders_shop_failed", error, { shopId: shop.id });
    }
  }
  logger.info("reminders_done", { shops: result.shops, sent: result.sent, failed: result.failed });
  return result;
}

async function remindShop(shop: Shop, tg: TelegramSender, now: Date, today: string) {
  const db = scopedDb(shop.id);
  const t = messages(shop.language);
  const currency = shopCurrency(shop);
  const policy = {
    maxSends: shop.reminderMaxSends,
    intervalDays: Math.max(1, shop.reminderIntervalDays),
  };
  const debts = await db.debt.findMany({
    where: {
      status: "OPEN",
      dueDate: { lte: new Date(`${today}T00:00:00.000Z`) },
      transaction: { confirmedAt: { not: null } },
    },
    include: { customer: true, reminders: { where: { status: "SENT" }, select: { sendAt: true } } },
  });
  const owners = await ownerChatIds(shop.id);
  let sent = 0;
  let failed = 0;

  for (const debt of debts) {
    const due = debt.dueDate ? keyFromDate(debt.dueDate) : null;
    const sentDates = debt.reminders.map((r) => localDate(r.sendAt));
    if (
      !due ||
      !shouldRemind({ dueDate: due, balanceMinor: debt.balanceMinor }, sentDates, policy, today)
    )
      continue;

    const balance = formatMoney(debt.balanceMinor, currency);
    const dueText = formatDay(due);
    const shopName = shop.name ?? "";
    let ok = true;
    try {
      if (debt.customer.telegramChatId) {
        await tg.sendMessage(
          debt.customer.telegramChatId,
          t.reminderToCustomer(shopName, balance, dueText),
        );
      } else {
        for (const chatId of owners) {
          await tg.sendMessage(chatId, t.reminderToOwner(debt.customer.name, balance, dueText));
          await tg.sendMessage(chatId, t.reminderForwardText(shopName, balance, dueText));
        }
      }
    } catch (error) {
      ok = false;
      await reportError("reminder_send_failed", error, { shopId: shop.id, debtId: debt.id });
    }
    await db.reminder.create({
      data: { shopId: shop.id, debtId: debt.id, sendAt: now, status: ok ? "SENT" : "FAILED" },
    });
    if (ok) sent += 1;
    else failed += 1;
  }
  return { sent, failed };
}
