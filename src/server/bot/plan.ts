import type { Extraction, ExtractedItem } from "@/server/ai/schemas";
import { isValidDueDate } from "@/server/dates";
import { MAX_MINOR, parseToMinor, type Currency } from "@/server/money";
import { nameKey } from "@/server/text";

/**
 * Turns an AI extraction into an exact draft. ALL arithmetic happens here, in code:
 * the AI only reports what the user said.
 */
export interface CatalogProduct {
  id: string;
  name: string;
  nameKey: string;
  unit: string | null;
  priceMinor: number | null;
  stockQty: number;
}

export interface PlannedLine {
  productId: string | null;
  description: string;
  quantity: number;
  unitPriceMinor: number | null;
  totalMinor: number;
}

export interface EntryPlan {
  type: "SALE" | "EXPENSE" | "PAYMENT";
  amountMinor: number;
  lines: PlannedLine[];
  customerName: string | null;
  dueDate: string | null;
  /** Credit sales: paid at the time of sale (recorded as a PAYMENT). Debt = amount - paidNow. */
  paidNowMinor: number;
  onCredit: boolean;
  description: string | null;
}

export type PlanProblem =
  | { kind: "amount" }
  | { kind: "customer" }
  | { kind: "items" }
  | { kind: "price"; item: string }
  | { kind: "dueDate" }
  | { kind: "badDueDate" }
  | { kind: "paidTooMuch" }
  | { kind: "unknownProduct"; name: string };

export type PlanResult<T> = { ok: true; plan: T } | { ok: false; problem: PlanProblem };

export interface PlanOptions {
  currency: Currency;
  today: string;
}

// Words that describe packaging/units rather than the product itself.
const FILLER = new Set([
  "of",
  "the",
  "a",
  "an",
  "bag",
  "bags",
  "piece",
  "pieces",
  "pcs",
  "pc",
  "tin",
  "tins",
  "box",
  "boxes",
  "kg",
  "kgs",
  "litre",
  "litres",
  "liter",
  "liters",
  "l",
  "unit",
  "units",
  "packet",
  "packets",
  "bottle",
  "bottles",
  "sack",
  "sacks",
  "carton",
  "cartons",
]);

function tokens(name: string): string[] {
  return nameKey(name)
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !FILLER.has(t))
    .map((t) => (t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t));
}

/** Finds the catalog product the user meant: exact name first, then a unique word match. */
export function matchProduct(name: string, catalog: CatalogProduct[]): CatalogProduct | null {
  const key = nameKey(name);
  const exact = catalog.find((p) => p.nameKey === key);
  if (exact) return exact;
  const wanted = tokens(name);
  if (wanted.length === 0) return null;
  const scored = catalog
    .map((product) => {
      const have = tokens(product.name);
      const shared = wanted.filter((t) => have.includes(t)).length;
      return { product, score: shared / Math.max(wanted.length, have.length) };
    })
    .filter((s) => s.score >= 0.5)
    .sort((a, b) => b.score - a.score);
  if (scored.length === 0) return null;
  if (scored.length > 1 && scored[0].score === scored[1].score) return null; // ambiguous
  return scored[0].product;
}

function toMinor(value: number | null, currency: Currency): number | null {
  return value === null ? null : parseToMinor(String(value), currency);
}

function safeProduct(a: number, b: number): number | null {
  const result = a * b;
  return Number.isSafeInteger(result) && result <= MAX_MINOR ? result : null;
}

function sum(values: number[]): number | null {
  const total = values.reduce((acc, v) => acc + v, 0);
  return total <= MAX_MINOR ? total : null;
}

/** Prices each line. Lines whose total can't be known yet get totalMinor = null. */
function priceLines(
  items: ExtractedItem[],
  catalog: CatalogProduct[],
  currency: Currency,
  useCatalogPrice: boolean,
): Array<Omit<PlannedLine, "totalMinor"> & { totalMinor: number | null }> {
  return items.map((item) => {
    const product = matchProduct(item.name, catalog);
    const quantity = item.quantity ?? 1;
    const statedUnit = toMinor(item.unitPrice, currency);
    const unitPriceMinor = statedUnit ?? (useCatalogPrice ? (product?.priceMinor ?? null) : null);
    const statedTotal = toMinor(item.lineTotal, currency);
    const totalMinor =
      statedTotal ?? (unitPriceMinor !== null ? safeProduct(unitPriceMinor, quantity) : null);
    return {
      productId: product?.id ?? null,
      description: product?.name ?? item.name.trim(),
      quantity,
      unitPriceMinor,
      totalMinor,
    };
  });
}

function checkDue(extraction: Extraction, today: string): PlanProblem | null {
  if (extraction.dueDate && !isValidDueDate(extraction.dueDate, today))
    return { kind: "badDueDate" };
  return null;
}

/** Owner entries: RECORD_SALE, RECORD_EXPENSE, RECORD_PAYMENT. */
export function planOwnerEntry(
  extraction: Extraction,
  catalog: CatalogProduct[],
  options: PlanOptions,
): PlanResult<EntryPlan> {
  const { currency, today } = options;
  const customerName = extraction.customerName?.trim() || null;
  const statedAmount = toMinor(extraction.amount, currency);

  if (extraction.intent === "RECORD_PAYMENT") {
    if (!customerName) return { ok: false, problem: { kind: "customer" } };
    if (!statedAmount) return { ok: false, problem: { kind: "amount" } };
    return {
      ok: true,
      plan: {
        type: "PAYMENT",
        amountMinor: statedAmount,
        lines: [],
        customerName,
        dueDate: null,
        paidNowMinor: statedAmount,
        onCredit: false,
        description: extraction.description,
      },
    };
  }

  const isSale = extraction.intent === "RECORD_SALE";
  const priced = priceLines(extraction.items, catalog, currency, isSale);

  // A single line with no price takes the stated total ("3 bags of cement for 4,500").
  if (priced.length === 1 && priced[0].totalMinor === null && statedAmount !== null) {
    priced[0].totalMinor = statedAmount;
  }

  let amountMinor: number | null = statedAmount;
  if (amountMinor === null) {
    if (priced.length === 0) {
      return { ok: false, problem: isSale ? { kind: "items" } : { kind: "amount" } };
    }
    const unpriced = priced.find((l) => l.totalMinor === null);
    if (unpriced) return { ok: false, problem: { kind: "price", item: unpriced.description } };
    amountMinor = sum(priced.map((l) => l.totalMinor ?? 0));
  }
  if (!amountMinor) return { ok: false, problem: { kind: "amount" } };

  // Lines without a known total are dropped from money but kept for stock (qty only).
  const lines: PlannedLine[] = priced.map((l) => ({ ...l, totalMinor: l.totalMinor ?? 0 }));

  if (!isSale) {
    return {
      ok: true,
      plan: {
        type: "EXPENSE",
        amountMinor,
        lines,
        customerName: null,
        dueDate: null,
        paidNowMinor: amountMinor,
        onCredit: false,
        description: extraction.description,
      },
    };
  }

  const dueProblem = checkDue(extraction, today);
  if (dueProblem) return { ok: false, problem: dueProblem };
  const onCredit = extraction.onCredit || extraction.dueDate !== null;
  if (onCredit && !customerName) return { ok: false, problem: { kind: "customer" } };
  // A credit sale is identified by its due date (reminders need one), so always ask for it.
  if (onCredit && !extraction.dueDate) return { ok: false, problem: { kind: "dueDate" } };
  const paidNow = onCredit ? (toMinor(extraction.amountPaidNow, currency) ?? 0) : amountMinor;
  if (paidNow > amountMinor) return { ok: false, problem: { kind: "paidTooMuch" } };

  return {
    ok: true,
    plan: {
      type: "SALE",
      amountMinor,
      lines,
      customerName,
      dueDate: onCredit ? extraction.dueDate : null,
      paidNowMinor: paidNow,
      onCredit,
      description: extraction.description,
    },
  };
}

/** Customer orders: only catalog products at catalog prices. Customers never set prices. */
export function planCustomerOrder(
  extraction: Extraction,
  catalog: CatalogProduct[],
): PlanResult<EntryPlan> {
  if (extraction.items.length === 0) return { ok: false, problem: { kind: "items" } };
  const lines: PlannedLine[] = [];
  for (const item of extraction.items) {
    const product = matchProduct(item.name, catalog);
    if (!product) return { ok: false, problem: { kind: "unknownProduct", name: item.name } };
    if (product.priceMinor === null)
      return { ok: false, problem: { kind: "price", item: product.name } };
    const quantity = item.quantity ?? 1;
    const totalMinor = safeProduct(product.priceMinor, quantity);
    if (totalMinor === null) return { ok: false, problem: { kind: "amount" } };
    lines.push({
      productId: product.id,
      description: product.name,
      quantity,
      unitPriceMinor: product.priceMinor,
      totalMinor,
    });
  }
  const amountMinor = sum(lines.map((l) => l.totalMinor));
  if (!amountMinor) return { ok: false, problem: { kind: "amount" } };
  return {
    ok: true,
    plan: {
      type: "SALE",
      amountMinor,
      lines,
      customerName: null,
      dueDate: null,
      paidNowMinor: amountMinor,
      onCredit: false,
      description: null,
    },
  };
}

export interface StockOp {
  productId: string | null;
  name: string;
  mode: "set" | "add";
  quantity: number;
}

/** UPDATE_STOCK: each item becomes a set/add operation; unknown names become new products. */
export function planStock(
  extraction: Extraction,
  catalog: CatalogProduct[],
): PlanResult<StockOp[]> {
  if (extraction.items.length === 0) return { ok: false, problem: { kind: "items" } };
  const ops: StockOp[] = [];
  for (const item of extraction.items) {
    if (item.quantity === null) return { ok: false, problem: { kind: "items" } };
    const product = matchProduct(item.name, catalog);
    ops.push({
      productId: product?.id ?? null,
      name: product?.name ?? item.name.trim(),
      mode: extraction.stockMode ?? "add",
      quantity: item.quantity,
    });
  }
  return { ok: true, plan: ops };
}
