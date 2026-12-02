import { addDays, formatDay, keyFromDate, startOfLocalDay } from "@/server/dates";
import type { ScopedDb } from "@/server/db/scoped";
import type { Messages } from "@/server/i18n";
import {
  bestSellers,
  debtsByCustomer,
  lowStock,
  periodTotals,
  totalOwed,
  type BestSeller,
  type CustomerDebt,
  type PeriodTotals,
} from "@/server/ledger/ledger";
import { formatMoney, type Currency } from "@/server/money";

/** Read models shared by the bot answers, the weekly report and the dashboard. */

export interface DateRange {
  start: string; // inclusive, YYYY-MM-DD local
  end: string; // inclusive
}

export async function confirmedEntries(db: ScopedDb, range: DateRange) {
  const rows = await db.transaction.findMany({
    where: {
      confirmedAt: { not: null },
      occurredAt: { gte: startOfLocalDay(range.start), lt: startOfLocalDay(addDays(range.end, 1)) },
    },
    include: { lineItems: true },
    orderBy: { occurredAt: "asc" },
  });
  return rows.map((r) => ({
    type: r.type,
    amountMinor: r.amountMinor,
    occurredAt: r.occurredAt,
    lines: r.lineItems.map((l) => ({
      productId: l.productId,
      description: l.description,
      quantity: l.quantity,
      totalMinor: l.totalMinor,
    })),
  }));
}

export async function openDebtSummary(db: ScopedDb, today: string): Promise<CustomerDebt[]> {
  const debts = await db.debt.findMany({
    where: { status: "OPEN", transaction: { confirmedAt: { not: null } } },
    include: { customer: { select: { name: true } } },
  });
  return debtsByCustomer(
    debts.map((d) => ({
      customerName: d.customer.name,
      balanceMinor: d.balanceMinor,
      dueDate: d.dueDate ? keyFromDate(d.dueDate) : null,
    })),
    today,
  );
}

export async function lowStockProducts(db: ScopedDb) {
  const products = await db.product.findMany({
    where: { reorderLevel: { gt: 0 } },
    select: { id: true, name: true, stockQty: true, reorderLevel: true, unit: true },
  });
  return lowStock(products);
}

export interface WeeklyData {
  range: DateRange;
  totals: PeriodTotals;
  best: BestSeller[];
  debts: CustomerDebt[];
  low: Array<{ name: string; stockQty: number; reorderLevel: number }>;
}

export async function weeklyData(
  db: ScopedDb,
  range: DateRange,
  today: string,
): Promise<WeeklyData> {
  const [entries, debts, low] = await Promise.all([
    confirmedEntries(db, range),
    openDebtSummary(db, today),
    lowStockProducts(db),
  ]);
  return { range, totals: periodTotals(entries), best: bestSellers(entries, 3), debts, low };
}

export function renderDebts(debts: CustomerDebt[], t: Messages, currency: Currency): string {
  if (debts.length === 0) return t.debtsNone;
  const money = (m: number) => formatMoney(m, currency);
  return [
    t.debtsHeader,
    ...debts.map((d) =>
      t.debtLine(
        d.customerName,
        money(d.balanceMinor),
        d.dueDate ? formatDay(d.dueDate) : null,
        d.overdue,
      ),
    ),
    t.debtsTotal(money(totalOwed(debts))),
  ].join("\n");
}

export function renderWeekly(data: WeeklyData, t: Messages, currency: Currency): string {
  const money = (m: number) => formatMoney(m, currency);
  const { totals } = data;
  const parts = [
    t.weekHeader(formatDay(data.range.start), formatDay(data.range.end)),
    t.weekLines(
      money(totals.salesMinor),
      money(totals.expensesMinor),
      money(totals.profitMinor),
      totals.saleCount,
    ),
  ];
  if (data.best.length > 0) {
    parts.push(
      "",
      t.bestSellers,
      ...data.best.map((b) => t.bestSellerLine(b.description, b.quantity)),
    );
  }
  if (data.debts.length > 0) parts.push("", renderDebts(data.debts, t, currency));
  if (data.low.length > 0) {
    parts.push(
      "",
      t.lowStockHeader,
      ...data.low.map((p) => t.lowStockLine(p.name, p.stockQty, p.reorderLevel)),
    );
  }
  return parts.join("\n");
}

/** Formatted facts handed to the AI reply writer (it may only rephrase these). */
export function weeklyFacts(data: WeeklyData, currency: Currency): Record<string, string> {
  const money = (m: number) => formatMoney(m, currency);
  return {
    period: `${formatDay(data.range.start)} – ${formatDay(data.range.end)}`,
    sales: money(data.totals.salesMinor),
    expenses: money(data.totals.expensesMinor),
    profit: money(data.totals.profitMinor),
    numberOfSales: String(data.totals.saleCount),
    bestSellers: data.best.map((b) => `${b.description} (${b.quantity})`).join(", ") || "none",
    owedToShop: money(totalOwed(data.debts)),
    lowStock: data.low.map((p) => `${p.name} (${p.stockQty})`).join(", ") || "none",
  };
}

export function renderStock(
  products: Array<{ name: string; stockQty: number; unit: string | null; reorderLevel?: number }>,
  t: Messages,
): string {
  if (products.length === 0) return t.stockEmpty;
  return [t.stockHeader, ...products.map((p) => t.stockLine(p.name, p.stockQty, p.unit))].join(
    "\n",
  );
}
