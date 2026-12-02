import { beforeEach, describe, expect, it } from "vitest";
import { dateFromKey } from "@/server/dates";
import { scopedDb } from "@/server/db/scoped";
import { runReminders } from "@/server/jobs/reminders";
import { runWeeklyReports } from "@/server/jobs/weekly-report";
import { FakeTelegram } from "../fakes/telegram";
import { createShop, resetDatabase } from "./db";

const OWNER_CHAT = 9001n;

async function shopWithOwner(name: string) {
  const shop = await createShop(name);
  await scopedDb(shop.id).telegramUser.create({
    data: {
      shopId: shop.id,
      telegramId: BigInt(Math.floor(Math.random() * 1e9)),
      chatId: OWNER_CHAT,
      role: "OWNER",
    },
  });
  return shop;
}

async function addDebt(
  shopId: string,
  customer: string,
  balanceMinor: number,
  due: string,
  chatId?: bigint,
) {
  const db = scopedDb(shopId);
  const c = await db.customer.create({
    data: {
      shopId,
      name: customer,
      nameKey: customer.toLowerCase(),
      telegramChatId: chatId ?? null,
    },
  });
  const tx = await db.transaction.create({
    data: {
      shopId,
      type: "SALE",
      amountMinor: balanceMinor,
      customerId: c.id,
      confirmedAt: new Date("2026-11-20"),
      occurredAt: new Date("2026-11-20"),
    },
  });
  return db.debt.create({
    data: {
      shopId,
      transactionId: tx.id,
      customerId: c.id,
      originalMinor: balanceMinor,
      balanceMinor,
      dueDate: dateFromKey(due),
    },
  });
}

const at = (iso: string) => new Date(iso);

describe("reminder job", () => {
  let tg: FakeTelegram;
  beforeEach(async () => {
    await resetDatabase();
    tg = new FakeTelegram();
  });

  it("reminds due debts only, via the customer when possible, else the owner", async () => {
    const shop = await shopWithOwner("Shop");
    await addDebt(shop.id, "Abebe", 450000, "2026-12-01");
    await addDebt(shop.id, "Hana", 100000, "2026-11-28", 7001n);
    await addDebt(shop.id, "Future", 5000, "2026-12-20");

    const result = await runReminders(tg, at("2026-12-01T06:00:00Z"));
    expect(result).toEqual({ shops: 1, sent: 2, failed: 0 });
    const toOwner = tg.sent.filter((m) => m.chatId === String(OWNER_CHAT)).map((m) => m.text);
    expect(toOwner[0]).toBe(
      "⏰ Reminder: Abebe owes 4,500 Br (due Tue, Dec 1). You can forward this message:",
    );
    expect(toOwner[1]).toContain("friendly reminder from Shop");
    expect(tg.sent.find((m) => m.chatId === "7001")?.text).toContain(
      "your balance of 1,000 Br was due Sat, Nov 28",
    );
    expect(tg.sent.some((m) => m.text.includes("Future"))).toBe(false);
  });

  it("respects the interval and the re-send limit", async () => {
    const shop = await shopWithOwner("Shop");
    await scopedDb(shop.id).shop.update({
      where: { id: shop.id },
      data: { reminderMaxSends: 2, reminderIntervalDays: 3 },
    });
    await addDebt(shop.id, "Abebe", 1000, "2026-12-01", 7001n);

    const sentOn = async (iso: string) => (await runReminders(tg, at(iso))).sent;
    expect(await sentOn("2026-12-01T06:00:00Z")).toBe(1);
    expect(await sentOn("2026-12-01T18:00:00Z")).toBe(0); // same day, cron ran twice
    expect(await sentOn("2026-12-03T06:00:00Z")).toBe(0); // interval not reached
    expect(await sentOn("2026-12-04T06:00:00Z")).toBe(1);
    expect(await sentOn("2026-12-10T06:00:00Z")).toBe(0); // limit of 2 reached
  });

  it("skips shops with reminders off and paid debts", async () => {
    const off = await shopWithOwner("Off");
    await scopedDb(off.id).shop.update({
      where: { id: off.id },
      data: { remindersEnabled: false },
    });
    await addDebt(off.id, "A", 1000, "2026-11-01");
    const on = await shopWithOwner("On");
    const debt = await addDebt(on.id, "B", 1000, "2026-11-01");
    await scopedDb(on.id).debt.update({
      where: { id: debt.id },
      data: { status: "PAID", balanceMinor: 0 },
    });
    expect(await runReminders(tg, at("2026-12-01T06:00:00Z"))).toEqual({
      shops: 1,
      sent: 0,
      failed: 0,
    });
  });
});

describe("weekly report job", () => {
  beforeEach(resetDatabase);

  it("sends last week's numbers once per Monday", async () => {
    const tg = new FakeTelegram();
    const shop = await shopWithOwner("Abebe Hardware");
    const db = scopedDb(shop.id);
    const cement = await db.product.create({
      data: {
        shopId: shop.id,
        name: "Cement bag",
        nameKey: "cement bag",
        stockQty: 3,
        reorderLevel: 10,
      },
    });
    const confirmed = {
      confirmedAt: new Date("2026-11-25T10:00:00Z"),
      occurredAt: new Date("2026-11-25T10:00:00Z"),
    };
    await db.transaction.create({
      data: {
        shopId: shop.id,
        type: "SALE",
        amountMinor: 450000,
        ...confirmed,
        lineItems: {
          create: [
            {
              shopId: shop.id,
              productId: cement.id,
              description: "Cement bag",
              quantity: 3,
              totalMinor: 450000,
            },
          ],
        },
      },
    });
    await db.transaction.create({
      data: { shopId: shop.id, type: "EXPENSE", amountMinor: 80000, ...confirmed },
    });
    // Outside last week and an unconfirmed draft: both ignored.
    await db.transaction.create({
      data: {
        shopId: shop.id,
        type: "SALE",
        amountMinor: 999,
        confirmedAt: new Date("2026-11-18"),
        occurredAt: new Date("2026-11-18"),
      },
    });
    await db.transaction.create({
      data: { shopId: shop.id, type: "SALE", amountMinor: 777, occurredAt: new Date("2026-11-26") },
    });
    await addDebt(shop.id, "Abebe", 450000, "2026-12-04");

    const monday = at("2026-11-30T06:00:00Z");
    const first = await runWeeklyReports(tg, monday);
    expect(first).toMatchObject({
      sent: 1,
      skipped: 0,
      range: { start: "2026-11-23", end: "2026-11-29" },
    });
    const text = tg.last().text;
    expect(text).toContain("Weekly report for Abebe Hardware");
    expect(text).toContain("Sales: 4,500 Br (1 sales)");
    expect(text).toContain("Expenses: 800 Br");
    expect(text).toContain("Profit: 3,700 Br");
    expect(text).toContain("• Cement bag: 3");
    expect(text).toContain("• Abebe: 4,500 Br (due Fri, Dec 4)");
    expect(text).toContain("• Cement bag: 3 left (reorder at 10)");

    const again = await runWeeklyReports(tg, at("2026-11-30T07:00:00Z"));
    expect(again).toMatchObject({ sent: 0, skipped: 1 });
    expect(tg.sent).toHaveLength(1);
  });
});
