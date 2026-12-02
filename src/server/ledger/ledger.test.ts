import { describe, expect, it } from "vitest";
import {
  allocatePayment,
  applyStockUpdate,
  bestSellers,
  checkStock,
  debtFromSale,
  debtsByCustomer,
  lowStock,
  periodTotals,
  shouldRemind,
  stockDeltas,
  totalOwed,
  type LedgerEntry,
} from "./ledger";

const line = (
  productId: string | null,
  description: string,
  quantity: number,
  totalMinor: number,
) => ({
  productId,
  description,
  quantity,
  totalMinor,
});

describe("sales, expenses and stock", () => {
  const sale: LedgerEntry = {
    type: "SALE",
    amountMinor: 600,
    lines: [
      line("p1", "Cement", 3, 450),
      line("p1", "Cement", 1, 150),
      line(null, "Delivery", 1, 0),
    ],
  };
  const purchase: LedgerEntry = {
    type: "EXPENSE",
    amountMinor: 1000,
    lines: [line("p1", "Cement", 10, 1000)],
  };

  it("computes stock deltas per product", () => {
    expect(stockDeltas(sale)).toEqual(new Map([["p1", -4]]));
    expect(stockDeltas(purchase)).toEqual(new Map([["p1", 10]]));
    expect(stockDeltas({ type: "PAYMENT", amountMinor: 5, lines: [] }).size).toBe(0);
  });

  it("blocks stock from going negative", () => {
    expect(checkStock(new Map([["p1", 4]]), stockDeltas(sale))).toEqual({ ok: true });
    expect(checkStock(new Map([["p1", 3]]), stockDeltas(sale))).toEqual({
      ok: false,
      productId: "p1",
      available: 3,
    });
  });

  it("applies manual stock updates", () => {
    expect(applyStockUpdate(5, "add", 20)).toBe(25);
    expect(applyStockUpdate(5, "set", 40)).toBe(40);
  });

  it("computes weekly totals and profit", () => {
    const payment: LedgerEntry = { type: "PAYMENT", amountMinor: 300, lines: [] };
    expect(periodTotals([sale, purchase, payment, sale])).toEqual({
      salesMinor: 1200,
      expensesMinor: 1000,
      paymentsMinor: 300,
      profitMinor: 200,
      saleCount: 2,
    });
    expect(periodTotals([])).toEqual({
      salesMinor: 0,
      expensesMinor: 0,
      paymentsMinor: 0,
      profitMinor: 0,
      saleCount: 0,
    });
  });

  it("ranks best sellers by quantity", () => {
    const other: LedgerEntry = {
      type: "SALE",
      amountMinor: 900,
      lines: [line("p2", "Rebar", 2, 900)],
    };
    expect(bestSellers([sale, other, purchase], 2)).toEqual([
      { description: "Cement", quantity: 4, revenueMinor: 600 },
      { description: "Rebar", quantity: 2, revenueMinor: 900 },
    ]);
  });
});

describe("debts and payments", () => {
  const debts = [
    { id: "d2", balanceMinor: 300, createdAt: new Date("2026-11-20") },
    { id: "d1", balanceMinor: 500, createdAt: new Date("2026-11-10") },
    { id: "d0", balanceMinor: 0, createdAt: new Date("2026-11-01") },
  ];

  it("computes the debt a credit sale leaves", () => {
    expect(debtFromSale(4500, 1000)).toBe(3500);
    expect(() => debtFromSale(100, 200)).toThrow(RangeError);
  });

  it("applies partial payments oldest first", () => {
    expect(allocatePayment(600, debts)).toEqual({
      ok: true,
      allocations: [
        { debtId: "d1", appliedMinor: 500, newBalanceMinor: 0 },
        { debtId: "d2", appliedMinor: 100, newBalanceMinor: 200 },
      ],
    });
    expect(allocatePayment(200, debts)).toEqual({
      ok: true,
      allocations: [{ debtId: "d1", appliedMinor: 200, newBalanceMinor: 300 }],
    });
  });

  it("can target a specific debt first", () => {
    expect(allocatePayment(100, debts, "d2")).toEqual({
      ok: true,
      allocations: [{ debtId: "d2", appliedMinor: 100, newBalanceMinor: 200 }],
    });
  });

  it("rejects overpayment and payments with no debt", () => {
    expect(allocatePayment(801, debts)).toEqual({
      ok: false,
      reason: "too_large",
      totalOwedMinor: 800,
    });
    expect(allocatePayment(1, [])).toEqual({ ok: false, reason: "no_debt", totalOwedMinor: 0 });
  });

  it("groups debts by customer with the earliest due date", () => {
    const result = debtsByCustomer(
      [
        { customerName: "Abebe", balanceMinor: 300, dueDate: "2026-12-05" },
        { customerName: "Sara", balanceMinor: 900, dueDate: null },
        { customerName: "Abebe", balanceMinor: 200, dueDate: "2026-11-28" },
        { customerName: "Paid", balanceMinor: 0, dueDate: "2026-11-01" },
      ],
      "2026-12-01",
    );
    expect(result).toEqual([
      { customerName: "Sara", balanceMinor: 900, dueDate: null, overdue: false },
      { customerName: "Abebe", balanceMinor: 500, dueDate: "2026-11-28", overdue: true },
    ]);
    expect(totalOwed([{ balanceMinor: 900 }, { balanceMinor: 500 }, { balanceMinor: -1 }])).toBe(
      1400,
    );
  });
});

describe("low stock and reminders", () => {
  it("lists products at or below reorder level", () => {
    const products = [
      { name: "A", stockQty: 5, reorderLevel: 10 },
      { name: "B", stockQty: 50, reorderLevel: 10 },
      { name: "C", stockQty: 0, reorderLevel: 0 },
      { name: "D", stockQty: 2, reorderLevel: 2 },
    ];
    expect(lowStock(products).map((p) => p.name)).toEqual(["D", "A"]);
  });

  it("respects due date, re-send limit and interval", () => {
    const policy = { maxSends: 3, intervalDays: 3 };
    const debt = { dueDate: "2026-12-01", balanceMinor: 100 };
    expect(shouldRemind(debt, [], policy, "2026-11-30")).toBe(false);
    expect(shouldRemind(debt, [], policy, "2026-12-01")).toBe(true);
    expect(shouldRemind(debt, ["2026-12-01"], policy, "2026-12-03")).toBe(false);
    expect(shouldRemind(debt, ["2026-12-01"], policy, "2026-12-04")).toBe(true);
    expect(
      shouldRemind(debt, ["2026-12-01", "2026-12-04", "2026-12-07"], policy, "2026-12-20"),
    ).toBe(false);
    expect(shouldRemind({ dueDate: null, balanceMinor: 100 }, [], policy, "2026-12-20")).toBe(
      false,
    );
    expect(shouldRemind({ ...debt, balanceMinor: 0 }, [], policy, "2026-12-20")).toBe(false);
  });
});
