import { describe, expect, it } from "vitest";
import type { Extraction } from "@/server/ai/schemas";
import {
  matchProduct,
  planCustomerOrder,
  planOwnerEntry,
  planStock,
  type CatalogProduct,
} from "./plan";

const catalog: CatalogProduct[] = [
  {
    id: "p1",
    name: "Cement bag",
    nameKey: "cement bag",
    unit: "bag",
    priceMinor: 150000,
    stockQty: 40,
  },
  {
    id: "p2",
    name: "Rebar 12mm",
    nameKey: "rebar 12mm",
    unit: null,
    priceMinor: 45000,
    stockQty: 5,
  },
  { id: "p3", name: "Paint 4L", nameKey: "paint 4l", unit: null, priceMinor: null, stockQty: 3 },
];

function extraction(partial: Partial<Extraction>): Extraction {
  return {
    intent: "RECORD_SALE",
    customerName: null,
    items: [],
    amount: null,
    amountPaidNow: null,
    onCredit: false,
    dueDate: null,
    description: null,
    stockMode: null,
    confidence: 0.9,
    missingFields: [],
    clarifyingQuestion: null,
    ...partial,
  };
}

const item = (name: string, quantity: number | null, unitPrice: number | null = null) => ({
  name,
  quantity,
  unitPrice,
  lineTotal: null,
});
const options = { currency: "ETB" as const, today: "2026-12-01" };

describe("matchProduct", () => {
  it("matches exact names, plurals and packaging words", () => {
    expect(matchProduct("cement bag", catalog)?.id).toBe("p1");
    expect(matchProduct("bags of cement", catalog)?.id).toBe("p1");
    expect(matchProduct("Rebar", catalog)?.id).toBe("p2");
    expect(matchProduct("sugar", catalog)).toBeNull();
  });
});

describe("planOwnerEntry", () => {
  it("prices a credit sale from the catalog and creates a debt", () => {
    const result = planOwnerEntry(
      extraction({
        customerName: "Abebe",
        items: [item("bags of cement", 3)],
        onCredit: true,
        dueDate: "2026-12-04",
      }),
      catalog,
      options,
    );
    expect(result).toEqual({
      ok: true,
      plan: expect.objectContaining({
        type: "SALE",
        amountMinor: 450000,
        customerName: "Abebe",
        dueDate: "2026-12-04",
        paidNowMinor: 0,
        onCredit: true,
        lines: [
          {
            productId: "p1",
            description: "Cement bag",
            quantity: 3,
            unitPriceMinor: 150000,
            totalMinor: 450000,
          },
        ],
      }),
    });
  });

  it("uses the stated total for a single unpriced line", () => {
    const result = planOwnerEntry(
      extraction({ items: [item("paint", 2)], amount: 2500 }),
      catalog,
      options,
    );
    expect(result.ok && result.plan.amountMinor).toBe(250000);
    expect(result.ok && result.plan.lines[0].totalMinor).toBe(250000);
  });

  it("sums several lines with stated unit prices", () => {
    const result = planOwnerEntry(
      extraction({ items: [item("cement", 2, 1400), item("rebar", 10)] }),
      catalog,
      options,
    );
    expect(result.ok && result.plan.amountMinor).toBe(280000 + 450000);
  });

  it("asks for a price when one is missing", () => {
    expect(planOwnerEntry(extraction({ items: [item("paint", 1)] }), catalog, options)).toEqual({
      ok: false,
      problem: { kind: "price", item: "Paint 4L" },
    });
  });

  it("handles partial payment at sale time", () => {
    const result = planOwnerEntry(
      extraction({
        customerName: "Sara",
        amount: 5000,
        amountPaidNow: 2000,
        onCredit: true,
        dueDate: "2026-12-10",
      }),
      catalog,
      options,
    );
    expect(result.ok && result.plan.paidNowMinor).toBe(200000);
    expect(result.ok && result.plan.onCredit).toBe(true);
  });

  it("rejects bad credit sales", () => {
    expect(planOwnerEntry(extraction({ amount: 100, onCredit: true }), catalog, options)).toEqual({
      ok: false,
      problem: { kind: "customer" },
    });
    expect(
      planOwnerEntry(
        extraction({ customerName: "A", amount: 100, dueDate: "2026-11-01" }),
        catalog,
        options,
      ),
    ).toEqual({ ok: false, problem: { kind: "badDueDate" } });
    expect(
      planOwnerEntry(
        extraction({
          customerName: "A",
          amount: 100,
          amountPaidNow: 200,
          onCredit: true,
          dueDate: "2026-12-10",
        }),
        catalog,
        options,
      ),
    ).toEqual({ ok: false, problem: { kind: "paidTooMuch" } });
  });

  it("asks when a credit sale has no due date", () => {
    expect(
      planOwnerEntry(
        extraction({ customerName: "A", amount: 100, onCredit: true }),
        catalog,
        options,
      ),
    ).toEqual({ ok: false, problem: { kind: "dueDate" } });
  });

  it("plans expenses and payments", () => {
    const expense = planOwnerEntry(
      extraction({ intent: "RECORD_EXPENSE", amount: 800, description: "transport" }),
      catalog,
      options,
    );
    expect(expense.ok && expense.plan).toMatchObject({ type: "EXPENSE", amountMinor: 80000 });

    const payment = planOwnerEntry(
      extraction({ intent: "RECORD_PAYMENT", customerName: "Abebe", amount: 2000 }),
      catalog,
      options,
    );
    expect(payment.ok && payment.plan).toMatchObject({ type: "PAYMENT", amountMinor: 200000 });
    expect(
      planOwnerEntry(extraction({ intent: "RECORD_PAYMENT", amount: 5 }), catalog, options),
    ).toEqual({
      ok: false,
      problem: { kind: "customer" },
    });
  });

  it("asks for items or amount when nothing is given", () => {
    expect(planOwnerEntry(extraction({}), catalog, options)).toEqual({
      ok: false,
      problem: { kind: "items" },
    });
  });
});

describe("planCustomerOrder", () => {
  it("uses catalog prices only", () => {
    const result = planCustomerOrder(
      extraction({ intent: "PLACE_ORDER", items: [item("cement", 2, 1)], amount: 1 }),
      catalog,
    );
    expect(result.ok && result.plan.amountMinor).toBe(300000);
  });

  it("refuses unknown or unpriced products", () => {
    expect(planCustomerOrder(extraction({ items: [item("sugar", 1)] }), catalog)).toEqual({
      ok: false,
      problem: { kind: "unknownProduct", name: "sugar" },
    });
    expect(planCustomerOrder(extraction({ items: [item("paint", 1)] }), catalog)).toEqual({
      ok: false,
      problem: { kind: "price", item: "Paint 4L" },
    });
  });
});

describe("planStock", () => {
  it("maps items to set/add operations and keeps unknown products as new", () => {
    const result = planStock(
      extraction({
        intent: "UPDATE_STOCK",
        stockMode: "set",
        items: [item("cement", 40), item("nails", 100)],
      }),
      catalog,
    );
    expect(result).toEqual({
      ok: true,
      plan: [
        { productId: "p1", name: "Cement bag", mode: "set", quantity: 40 },
        { productId: null, name: "nails", mode: "set", quantity: 100 },
      ],
    });
  });
});
