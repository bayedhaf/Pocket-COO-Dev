import { addDays, localDate } from "@/server/dates";

/** Pure helpers for dashboard numbers. All amounts are integer minor units. */

export interface DatedEntry {
  type: "SALE" | "EXPENSE" | "PAYMENT";
  amountMinor: number;
  occurredAt: Date;
}

export interface DayTotals {
  date: string;
  salesMinor: number;
  expensesMinor: number;
  profitMinor: number;
}

/** One row per day from `start` to `end` (inclusive), zero-filled. */
export function dailyTotals(
  entries: DatedEntry[],
  start: string,
  end: string,
  timeZone?: string,
): DayTotals[] {
  const days: DayTotals[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    days.push({ date: d, salesMinor: 0, expensesMinor: 0, profitMinor: 0 });
  }
  const byDate = new Map(days.map((day) => [day.date, day]));
  for (const entry of entries) {
    const day = byDate.get(localDate(entry.occurredAt, timeZone));
    if (!day) continue;
    if (entry.type === "SALE") day.salesMinor += entry.amountMinor;
    if (entry.type === "EXPENSE") day.expensesMinor += entry.amountMinor;
  }
  for (const day of days) day.profitMinor = day.salesMinor - day.expensesMinor;
  return days;
}

export type Delta = { kind: "none" } | { kind: "new" } | { kind: "change"; percent: number };

/** Change from yesterday to today, as a whole percentage. */
export function delta(today: number, yesterday: number): Delta {
  if (yesterday === 0) return today === 0 ? { kind: "none" } : { kind: "new" };
  return { kind: "change", percent: Math.round(((today - yesterday) / Math.abs(yesterday)) * 100) };
}

/** Index of the highest value (first one on ties), or -1 when everything is zero. */
export function bestIndex(values: number[]): number {
  let best = -1;
  let max = 0;
  values.forEach((v, i) => {
    if (v > max) {
      max = v;
      best = i;
    }
  });
  return best;
}
