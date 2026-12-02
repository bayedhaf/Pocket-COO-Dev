/**
 * Pure ledger maths. No I/O, no dates from the clock, no AI: everything is integers in
 * minor units (money) or whole units (stock). Fully unit tested.
 */

export type EntryType = "SALE" | "EXPENSE" | "PAYMENT";

export interface LedgerLine {
  productId: string | null;
  description: string;
  quantity: number;
  totalMinor: number;
}

export interface LedgerEntry {
  type: EntryType;
  amountMinor: number;
  lines: LedgerLine[];
}

/** Stock movement caused by an entry: sales take stock out, purchases (expenses) put it in. */
export function stockDeltas(entry: LedgerEntry): Map<string, number> {
  const sign = entry.type === "SALE" ? -1 : entry.type === "EXPENSE" ? 1 : 0;
  const deltas = new Map<string, number>();
  if (sign === 0) return deltas;
  for (const line of entry.lines) {
    if (!line.productId) continue;
    deltas.set(line.productId, (deltas.get(line.productId) ?? 0) + sign * line.quantity);
  }
  return deltas;
}

export type StockCheck = { ok: true } | { ok: false; productId: string; available: number };

/** Fails when applying the deltas would take any product below zero. */
export function checkStock(current: Map<string, number>, deltas: Map<string, number>): StockCheck {
  for (const [productId, delta] of deltas) {
    const available = current.get(productId) ?? 0;
    if (available + delta < 0) return { ok: false, productId, available };
  }
  return { ok: true };
}

/** New stock level for a manual stock update ("set to 40" or "add 20"). */
export function applyStockUpdate(current: number, mode: "set" | "add", quantity: number): number {
  return mode === "set" ? quantity : current + quantity;
}

/** Balance a credit sale leaves owing. */
export function debtFromSale(amountMinor: number, paidNowMinor: number): number {
  if (paidNowMinor < 0 || paidNowMinor > amountMinor) {
    throw new RangeError("paidNow must be between 0 and the sale amount");
  }
  return amountMinor - paidNowMinor;
}

export interface OpenDebt {
  id: string;
  balanceMinor: number;
  createdAt: Date;
}

export interface Allocation {
  debtId: string;
  appliedMinor: number;
  newBalanceMinor: number;
}

export type PaymentAllocation =
  | { ok: true; allocations: Allocation[] }
  | { ok: false; reason: "no_debt" | "too_large"; totalOwedMinor: number };

/**
 * Splits a payment across open debts, oldest first (or a preferred debt first).
 * Overpayment is rejected so balances never go negative.
 */
export function allocatePayment(
  paymentMinor: number,
  debts: OpenDebt[],
  preferredDebtId?: string,
): PaymentAllocation {
  const open = debts.filter((d) => d.balanceMinor > 0);
  const totalOwedMinor = open.reduce((sum, d) => sum + d.balanceMinor, 0);
  if (open.length === 0) return { ok: false, reason: "no_debt", totalOwedMinor };
  if (paymentMinor > totalOwedMinor) return { ok: false, reason: "too_large", totalOwedMinor };

  const ordered = [...open].sort((a, b) => {
    if (a.id === preferredDebtId) return -1;
    if (b.id === preferredDebtId) return 1;
    return a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id);
  });

  let remaining = paymentMinor;
  const allocations: Allocation[] = [];
  for (const debt of ordered) {
    if (remaining === 0) break;
    const applied = Math.min(remaining, debt.balanceMinor);
    remaining -= applied;
    allocations.push({
      debtId: debt.id,
      appliedMinor: applied,
      newBalanceMinor: debt.balanceMinor - applied,
    });
  }
  return { ok: true, allocations };
}

export interface PeriodTotals {
  salesMinor: number;
  expensesMinor: number;
  paymentsMinor: number;
  profitMinor: number;
  saleCount: number;
}

/** Totals for a set of confirmed entries. Profit = sales - expenses (cash-agnostic MVP). */
export function periodTotals(entries: LedgerEntry[]): PeriodTotals {
  let salesMinor = 0;
  let expensesMinor = 0;
  let paymentsMinor = 0;
  let saleCount = 0;
  for (const e of entries) {
    if (e.type === "SALE") {
      salesMinor += e.amountMinor;
      saleCount += 1;
    } else if (e.type === "EXPENSE") {
      expensesMinor += e.amountMinor;
    } else {
      paymentsMinor += e.amountMinor;
    }
  }
  return {
    salesMinor,
    expensesMinor,
    paymentsMinor,
    profitMinor: salesMinor - expensesMinor,
    saleCount,
  };
}

export interface BestSeller {
  description: string;
  quantity: number;
  revenueMinor: number;
}

/** Top products by quantity sold (ties broken by revenue, then name). */
export function bestSellers(entries: LedgerEntry[], limit = 3): BestSeller[] {
  const byKey = new Map<string, BestSeller>();
  for (const e of entries) {
    if (e.type !== "SALE") continue;
    for (const line of e.lines) {
      const key = line.productId ?? `name:${line.description.toLowerCase()}`;
      const current = byKey.get(key) ?? {
        description: line.description,
        quantity: 0,
        revenueMinor: 0,
      };
      current.quantity += line.quantity;
      current.revenueMinor += line.totalMinor;
      byKey.set(key, current);
    }
  }
  return [...byKey.values()]
    .sort(
      (a, b) =>
        b.quantity - a.quantity ||
        b.revenueMinor - a.revenueMinor ||
        a.description.localeCompare(b.description),
    )
    .slice(0, limit);
}

export interface DebtSummaryInput {
  customerName: string;
  balanceMinor: number;
  dueDate: string | null;
}

export interface CustomerDebt {
  customerName: string;
  balanceMinor: number;
  /** Earliest due date among this customer's open debts. */
  dueDate: string | null;
  overdue: boolean;
}

/** Groups open debts by customer, largest balance first. */
export function debtsByCustomer(debts: DebtSummaryInput[], today: string): CustomerDebt[] {
  const byName = new Map<string, CustomerDebt>();
  for (const d of debts) {
    if (d.balanceMinor <= 0) continue;
    const current = byName.get(d.customerName) ?? {
      customerName: d.customerName,
      balanceMinor: 0,
      dueDate: null,
      overdue: false,
    };
    current.balanceMinor += d.balanceMinor;
    if (d.dueDate && (!current.dueDate || d.dueDate < current.dueDate)) current.dueDate = d.dueDate;
    current.overdue = current.dueDate !== null && current.dueDate < today;
    byName.set(d.customerName, current);
  }
  return [...byName.values()].sort((a, b) => b.balanceMinor - a.balanceMinor);
}

export function totalOwed(debts: Array<{ balanceMinor: number }>): number {
  return debts.reduce((sum, d) => sum + Math.max(0, d.balanceMinor), 0);
}

export interface StockItem {
  name: string;
  stockQty: number;
  reorderLevel: number;
}

/** Products at or below their reorder level (only when a reorder level is set). */
export function lowStock<T extends StockItem>(products: T[]): T[] {
  return products
    .filter((p) => p.reorderLevel > 0 && p.stockQty <= p.reorderLevel)
    .sort((a, b) => a.stockQty - b.stockQty || a.name.localeCompare(b.name));
}

export interface ReminderPolicy {
  maxSends: number;
  intervalDays: number;
}

/**
 * Whether a debt should get a reminder today: it must be due or overdue, under the
 * re-send limit, and the last reminder must be at least `intervalDays` old.
 */
export function shouldRemind(
  debt: { dueDate: string | null; balanceMinor: number },
  sentDates: string[],
  policy: ReminderPolicy,
  today: string,
): boolean {
  if (!debt.dueDate || debt.balanceMinor <= 0 || debt.dueDate > today) return false;
  if (sentDates.length >= policy.maxSends) return false;
  const last = [...sentDates].sort().at(-1);
  if (!last) return true;
  const elapsed = (Date.parse(today) - Date.parse(last)) / 86_400_000;
  return elapsed >= policy.intervalDays;
}
