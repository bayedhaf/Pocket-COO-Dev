import { z } from "zod";
import { INTENTS, type Extraction, type ReceiptExtraction } from "../src/server/ai/schemas";

/** Eval file format and pure scoring. The runner lives in scripts/run-evals.ts. */

const expectedItem = z.object({
  name: z.string(),
  quantity: z.number().int().optional(),
  unitPrice: z.number().optional(),
});

const expectedExtraction = z.object({
  intent: z.enum(INTENTS),
  customerName: z.string().optional(),
  items: z.array(expectedItem).optional(),
  amount: z.number().optional(),
  amountPaidNow: z.number().optional(),
  onCredit: z.boolean().optional(),
  dueDate: z.string().optional(),
  stockMode: z.enum(["set", "add"]).optional(),
  expectClarification: z.boolean().optional(),
});

const expectedReceipt = z.object({
  isReceipt: z.boolean(),
  merchant: z.string().optional(),
  date: z.string().optional(),
  total: z.number().optional(),
});

const textCase = z.object({
  id: z.string(),
  kind: z.enum(["text", "voice_transcript"]),
  role: z.enum(["OWNER", "CUSTOMER"]).default("OWNER"),
  input: z.string(),
  expected: expectedExtraction,
});

const receiptCase = z.object({
  id: z.string(),
  kind: z.literal("receipt"),
  lines: z.array(z.string()).min(1),
  expected: expectedReceipt,
});

export const evalFileSchema = z.object({
  today: z.string(),
  weekday: z.string(),
  currency: z.string(),
  knownCustomers: z.array(z.string()),
  knownProducts: z.array(z.string()),
  cases: z.array(z.discriminatedUnion("kind", [textCase, receiptCase])).min(40),
});

export type EvalFile = z.infer<typeof evalFileSchema>;
export type EvalCase = EvalFile["cases"][number];
export type TextCase = z.infer<typeof textCase>;
export type ReceiptCase = z.infer<typeof receiptCase>;

export interface CaseScore {
  id: string;
  /** Intent label used for grouping ("RECEIPT" for receipt cases). */
  label: string;
  intentOk: boolean;
  fieldsOk: boolean;
  failures: string[];
}

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase();

export function scoreExtraction(c: TextCase, actual: Extraction): CaseScore {
  const e = c.expected;
  const failures: string[] = [];
  const check = (ok: boolean, message: string) => {
    if (!ok) failures.push(message);
  };

  const intentOk = actual.intent === e.intent;
  check(intentOk, `intent ${actual.intent} != ${e.intent}`);
  if (e.customerName !== undefined) {
    check(
      norm(actual.customerName) === norm(e.customerName),
      `customer ${actual.customerName} != ${e.customerName}`,
    );
  }
  if (e.amount !== undefined)
    check(actual.amount === e.amount, `amount ${actual.amount} != ${e.amount}`);
  if (e.amountPaidNow !== undefined) {
    check(
      actual.amountPaidNow === e.amountPaidNow,
      `paidNow ${actual.amountPaidNow} != ${e.amountPaidNow}`,
    );
  }
  if (e.onCredit !== undefined)
    check(actual.onCredit === e.onCredit, `onCredit ${actual.onCredit} != ${e.onCredit}`);
  if (e.dueDate !== undefined)
    check(actual.dueDate === e.dueDate, `dueDate ${actual.dueDate} != ${e.dueDate}`);
  if (e.stockMode !== undefined)
    check(actual.stockMode === e.stockMode, `stockMode ${actual.stockMode} != ${e.stockMode}`);
  if (e.expectClarification) {
    check(
      actual.confidence < 0.6 || actual.clarifyingQuestion !== null,
      "expected a clarifying question or low confidence",
    );
  }
  for (const want of e.items ?? []) {
    const got = actual.items.find((i) => norm(i.name).includes(norm(want.name)));
    if (!got) {
      failures.push(`missing item ${want.name}`);
      continue;
    }
    if (want.quantity !== undefined)
      check(got.quantity === want.quantity, `${want.name} qty ${got.quantity} != ${want.quantity}`);
    if (want.unitPrice !== undefined) {
      check(
        got.unitPrice === want.unitPrice,
        `${want.name} unitPrice ${got.unitPrice} != ${want.unitPrice}`,
      );
    }
  }
  return { id: c.id, label: e.intent, intentOk, fieldsOk: failures.length === 0, failures };
}

export function scoreReceipt(c: ReceiptCase, actual: ReceiptExtraction): CaseScore {
  const e = c.expected;
  const failures: string[] = [];
  const intentOk = actual.isReceipt === e.isReceipt;
  if (!intentOk) failures.push(`isReceipt ${actual.isReceipt} != ${e.isReceipt}`);
  if (e.merchant !== undefined && !norm(actual.merchant).includes(norm(e.merchant))) {
    failures.push(`merchant ${actual.merchant} !~ ${e.merchant}`);
  }
  if (e.date !== undefined && actual.date !== e.date)
    failures.push(`date ${actual.date} != ${e.date}`);
  if (e.total !== undefined && actual.total !== e.total)
    failures.push(`total ${actual.total} != ${e.total}`);
  return { id: c.id, label: "RECEIPT", intentOk, fieldsOk: failures.length === 0, failures };
}

export function failedCase(c: EvalCase, error: string): CaseScore {
  const label = c.kind === "receipt" ? "RECEIPT" : c.expected.intent;
  return { id: c.id, label, intentOk: false, fieldsOk: false, failures: [`error: ${error}`] };
}

export interface Summary {
  label: string;
  cases: number;
  intentAccuracy: number;
  fieldAccuracy: number;
}

/** Accuracy per intent (plus an ALL row). Accuracy = share of cases that passed. */
export function summarize(scores: CaseScore[]): Summary[] {
  const groups = new Map<string, CaseScore[]>();
  for (const s of scores) groups.set(s.label, [...(groups.get(s.label) ?? []), s]);
  const row = (label: string, list: CaseScore[]): Summary => ({
    label,
    cases: list.length,
    intentAccuracy: list.filter((s) => s.intentOk).length / list.length,
    fieldAccuracy: list.filter((s) => s.fieldsOk).length / list.length,
  });
  const rows = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([l, list]) => row(l, list));
  return scores.length > 0 ? [...rows, row("ALL", scores)] : rows;
}

export function formatSummary(rows: Summary[]): string {
  const pct = (n: number) => `${(n * 100).toFixed(0)}%`.padStart(6);
  const header = `${"intent".padEnd(16)} ${"cases".padStart(5)} ${"intent".padStart(6)} ${"fields".padStart(6)}`;
  return [
    header,
    ...rows.map(
      (r) =>
        `${r.label.padEnd(16)} ${String(r.cases).padStart(5)} ${pct(r.intentAccuracy)} ${pct(r.fieldAccuracy)}`,
    ),
  ].join("\n");
}
