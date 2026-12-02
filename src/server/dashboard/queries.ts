import type { Prisma } from "@/generated/prisma/client";
import { addDays, keyFromDate, localDate, startOfLocalDay, weekRange } from "@/server/dates";
import type { ScopedDb } from "@/server/db/scoped";
import { lowStock, periodTotals, totalOwed } from "@/server/ledger/ledger";
import { confirmedEntries, openDebtSummary } from "@/server/reports";
import type { CsvTransaction } from "./csv";
import type { TransactionFilters } from "./filters";

/** Read models for the dashboard. Every query runs on the signed-in shop's scoped client. */

export async function getShop(db: ScopedDb) {
  return db.shop.findUniqueOrThrow({ where: { id: db.shopId } });
}

export interface WeekPoint {
  weekStart: string;
  salesMinor: number;
  expensesMinor: number;
}

export async function getOverview(db: ScopedDb, now: Date) {
  const today = localDate(now);
  const thisWeek = weekRange(today);
  const firstWeek = addDays(thisWeek.start, -7 * 7);
  const [entries, debts, products] = await Promise.all([
    confirmedEntries(db, { start: firstWeek, end: today }),
    openDebtSummary(db, today),
    db.product.findMany({ select: { name: true, stockQty: true, reorderLevel: true } }),
  ]);

  const weeks: WeekPoint[] = Array.from({ length: 8 }, (_, i) => ({
    weekStart: addDays(firstWeek, i * 7),
    salesMinor: 0,
    expensesMinor: 0,
  }));
  for (const entry of entries) {
    const start = weekRange(localDate(entry.occurredAt)).start;
    const week = weeks.find((w) => w.weekStart === start);
    if (!week) continue;
    if (entry.type === "SALE") week.salesMinor += entry.amountMinor;
    if (entry.type === "EXPENSE") week.expensesMinor += entry.amountMinor;
  }

  const startOfWeek = startOfLocalDay(thisWeek.start);
  const week = periodTotals(entries.filter((e) => e.occurredAt >= startOfWeek));
  return {
    week,
    weekStart: thisWeek.start,
    owedMinor: totalOwed(debts),
    overdueCount: debts.filter((d) => d.overdue).length,
    debtorCount: debts.length,
    lowStock: lowStock(products),
    weeks,
  };
}

export async function listTransactions(db: ScopedDb, filters: TransactionFilters, take = 200) {
  const where: Prisma.TransactionWhereInput = {
    ...(filters.type ? { type: filters.type } : {}),
    ...(filters.status === "confirmed" ? { confirmedAt: { not: null } } : {}),
    ...(filters.status === "draft" ? { confirmedAt: null, cancelledAt: null } : {}),
    ...(filters.status === "all" ? { cancelledAt: null } : {}),
    occurredAt: {
      ...(filters.from ? { gte: startOfLocalDay(filters.from) } : {}),
      ...(filters.to ? { lt: startOfLocalDay(addDays(filters.to, 1)) } : {}),
    },
  };
  const rows = await db.transaction.findMany({
    where,
    include: { customer: { select: { name: true } }, lineItems: true },
    orderBy: { occurredAt: "desc" },
    take,
  });
  return rows.map((r) => ({
    id: r.id,
    date: localDate(r.occurredAt),
    type: r.type,
    status: r.confirmedAt ? "confirmed" : "draft",
    customer: r.customer?.name ?? "",
    items: r.lineItems.map((l) => `${l.quantity} × ${l.description}`).join(", "),
    description: r.description ?? "",
    amountMinor: r.amountMinor,
    source: r.source,
  }));
}

export type TransactionRow = Awaited<ReturnType<typeof listTransactions>>[number];

export function toCsvRows(rows: TransactionRow[]): CsvTransaction[] {
  return rows.map(({ date, type, status, customer, items, description, amountMinor }) => ({
    date,
    type,
    status,
    customer,
    items,
    description,
    amountMinor,
  }));
}

export async function listOpenDebts(db: ScopedDb, now: Date) {
  const today = localDate(now);
  const debts = await db.debt.findMany({
    where: { status: "OPEN", transaction: { confirmedAt: { not: null } } },
    include: {
      customer: { select: { name: true } },
      reminders: { where: { status: "SENT" }, select: { id: true } },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
  });
  return debts.map((d) => {
    const due = d.dueDate ? keyFromDate(d.dueDate) : null;
    return {
      id: d.id,
      customer: d.customer.name,
      originalMinor: d.originalMinor,
      balanceMinor: d.balanceMinor,
      dueDate: due,
      overdue: due !== null && due < today,
      remindersSent: d.reminders.length,
    };
  });
}

export async function listProducts(db: ScopedDb) {
  const products = await db.product.findMany({ orderBy: { name: "asc" } });
  return products.map((p) => ({ ...p, low: p.reorderLevel > 0 && p.stockQty <= p.reorderLevel }));
}

export async function listCustomers(db: ScopedDb) {
  const customers = await db.customer.findMany({
    orderBy: { name: "asc" },
    include: {
      debts: { where: { status: "OPEN" }, select: { balanceMinor: true } },
      transactions: {
        where: { confirmedAt: { not: null }, type: "SALE" },
        select: { occurredAt: true, amountMinor: true },
      },
    },
  });
  return customers.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    onTelegram: c.telegramChatId !== null,
    owedMinor: totalOwed(c.debts),
    salesCount: c.transactions.length,
    salesMinor: c.transactions.reduce((sum, t) => sum + t.amountMinor, 0),
    lastPurchase: c.transactions.length
      ? localDate(new Date(Math.max(...c.transactions.map((t) => t.occurredAt.getTime()))))
      : null,
  }));
}
