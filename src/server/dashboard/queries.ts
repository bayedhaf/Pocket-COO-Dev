import type { Prisma } from "@/generated/prisma/client";
import { addDays, keyFromDate, localDate, startOfLocalDay } from "@/server/dates";
import type { ScopedDb } from "@/server/db/scoped";
import { lowStock, totalOwed } from "@/server/ledger/ledger";
import { confirmedEntries, openDebtSummary } from "@/server/reports";
import type { CsvTransaction } from "./csv";
import type { TransactionFilters } from "./filters";
import { bestIndex, dailyTotals, delta } from "./series";

/** Read models for the dashboard. Every query runs on the signed-in shop's scoped client. */

export async function getShop(db: ScopedDb) {
  return db.shop.findUniqueOrThrow({ where: { id: db.shopId } });
}

/** Everything the Overview page shows, computed from the shop's confirmed data. */
export async function getDashboard(db: ScopedDb, now: Date) {
  const today = localDate(now);
  const chartStart = addDays(today, -13);
  const [entries, debts, products, recent, newCredit] = await Promise.all([
    confirmedEntries(db, { start: chartStart, end: today }),
    openDebtSummary(db, today),
    db.product.findMany({ select: { name: true, stockQty: true, reorderLevel: true } }),
    db.transaction.findMany({
      where: { cancelledAt: null },
      include: {
        customer: { select: { name: true } },
        lineItems: { select: { quantity: true, description: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    db.debt.findMany({
      where: {
        createdAt: { gte: startOfLocalDay(addDays(today, -6)) },
        transaction: { confirmedAt: { not: null } },
      },
      select: { originalMinor: true, createdAt: true },
    }),
  ]);

  const days = dailyTotals(entries, chartStart, today);
  const last7 = days.slice(-7);
  const [yesterday, current] = days.slice(-2);
  const creditByDay = dailyTotals(
    newCredit.map((d) => ({
      type: "SALE" as const,
      amountMinor: d.originalMinor,
      occurredAt: d.createdAt,
    })),
    addDays(today, -6),
    today,
  );

  return {
    today,
    kpis: {
      sales: {
        value: current.salesMinor,
        delta: delta(current.salesMinor, yesterday.salesMinor),
        spark: last7.map((d) => d.salesMinor),
      },
      expenses: {
        value: current.expensesMinor,
        delta: delta(current.expensesMinor, yesterday.expensesMinor),
        spark: last7.map((d) => d.expensesMinor),
      },
      profit: {
        value: current.profitMinor,
        delta: delta(current.profitMinor, yesterday.profitMinor),
        spark: last7.map((d) => d.profitMinor),
      },
      owed: {
        value: totalOwed(debts),
        overdue: debts.filter((d) => d.overdue).length,
        debtors: debts.length,
        spark: creditByDay.map((d) => d.salesMinor),
      },
    },
    chart: days.map((d) => ({ date: d.date, salesMinor: d.salesMinor })),
    bestDay: bestIndex(days.map((d) => d.salesMinor)),
    debts: debts.slice(0, 5),
    lowStock: lowStock(products),
    activity: recent.map((r) => ({
      id: r.id,
      type: r.type,
      draft: r.confirmedAt === null,
      customer: r.customer?.name ?? null,
      summary:
        r.lineItems.map((l) => `${l.quantity} × ${l.description}`).join(", ") ||
        r.description ||
        null,
      amountMinor: r.amountMinor,
      date: localDate(r.occurredAt),
    })),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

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
