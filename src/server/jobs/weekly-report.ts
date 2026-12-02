import { shopCurrency } from "@/server/bot/context";
import { addDays, localDate, startOfLocalDay, weekRange } from "@/server/dates";
import { scopedDb } from "@/server/db/scoped";
import { messages } from "@/server/i18n";
import { logger, reportError } from "@/server/logger";
import { renderWeekly, weeklyData } from "@/server/reports";
import { activeShops, ownerChatIds } from "@/server/system/shops";
import type { TelegramSender } from "@/server/telegram/types";

const REPORT_KIND = "weekly_report";

/**
 * Monday job: last week's sales, expenses, profit, best sellers, who owes money and
 * low-stock items, sent to each shop owner. Skips shops already sent a report today,
 * so a duplicate cron invocation is harmless.
 */
export async function runWeeklyReports(tg: TelegramSender, now: Date) {
  const today = localDate(now);
  const range = weekRange(addDays(today, -7));
  let sent = 0;
  let skipped = 0;
  for (const shop of await activeShops()) {
    const db = scopedDb(shop.id);
    try {
      const already = await db.messageLog.count({
        where: { kind: REPORT_KIND, direction: "OUT", createdAt: { gte: startOfLocalDay(today) } },
      });
      if (already > 0) {
        skipped += 1;
        continue;
      }
      const t = messages(shop.language);
      const data = await weeklyData(db, range, today);
      const text = `${t.weeklyReportTitle(shop.name ?? "")}\n\n${renderWeekly(data, t, shopCurrency(shop))}`;
      for (const chatId of await ownerChatIds(shop.id)) await tg.sendMessage(chatId, text);
      await db.messageLog.create({
        data: { shopId: shop.id, direction: "OUT", kind: REPORT_KIND },
      });
      sent += 1;
    } catch (error) {
      await reportError("weekly_report_failed", error, { shopId: shop.id });
    }
  }
  logger.info("weekly_reports_done", { sent, skipped });
  return { sent, skipped, range };
}
