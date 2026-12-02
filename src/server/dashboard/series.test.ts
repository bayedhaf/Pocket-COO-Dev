import { describe, expect, it } from "vitest";
import { bestIndex, dailyTotals, delta } from "./series";

describe("dashboard series", () => {
  it("builds zero-filled daily totals in the local timezone", () => {
    const days = dailyTotals(
      [
        { type: "SALE", amountMinor: 1000, occurredAt: new Date("2026-12-01T22:00:00Z") }, // Dec 2 in Addis
        { type: "EXPENSE", amountMinor: 300, occurredAt: new Date("2026-12-02T08:00:00Z") },
        { type: "PAYMENT", amountMinor: 999, occurredAt: new Date("2026-12-02T08:00:00Z") },
        { type: "SALE", amountMinor: 5, occurredAt: new Date("2026-11-20T08:00:00Z") }, // outside
      ],
      "2026-12-01",
      "2026-12-03",
      "Africa/Addis_Ababa",
    );
    expect(days).toEqual([
      { date: "2026-12-01", salesMinor: 0, expensesMinor: 0, profitMinor: 0 },
      { date: "2026-12-02", salesMinor: 1000, expensesMinor: 300, profitMinor: 700 },
      { date: "2026-12-03", salesMinor: 0, expensesMinor: 0, profitMinor: 0 },
    ]);
  });

  it("describes the change from yesterday", () => {
    expect(delta(150, 100)).toEqual({ kind: "change", percent: 50 });
    expect(delta(50, 100)).toEqual({ kind: "change", percent: -50 });
    expect(delta(10, 0)).toEqual({ kind: "new" });
    expect(delta(0, 0)).toEqual({ kind: "none" });
    expect(delta(-50, -100)).toEqual({ kind: "change", percent: 50 });
  });

  it("finds the best day", () => {
    expect(bestIndex([0, 5, 9, 9, 2])).toBe(2);
    expect(bestIndex([0, 0])).toBe(-1);
  });
});
