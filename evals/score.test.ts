import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extraction, item } from "../tests/fakes/ai";
import {
  evalFileSchema,
  formatSummary,
  scoreExtraction,
  scoreReceipt,
  summarize,
  type TextCase,
} from "./score";

const saleCase: TextCase = {
  id: "s",
  kind: "text",
  role: "OWNER",
  input: "Sold 3 bags of cement to Abebe, he pays Friday",
  expected: {
    intent: "RECORD_SALE",
    customerName: "Abebe",
    items: [{ name: "cement", quantity: 3 }],
    onCredit: true,
    dueDate: "2026-12-04",
  },
};

describe("eval scoring", () => {
  it("the eval file is valid and has at least 40 cases", () => {
    const file = evalFileSchema.parse(JSON.parse(readFileSync("evals/cases.json", "utf8")));
    expect(file.cases.length).toBeGreaterThanOrEqual(40);
    expect(new Set(file.cases.map((c) => c.id)).size).toBe(file.cases.length);
    expect(file.cases.some((c) => c.kind === "voice_transcript")).toBe(true);
    expect(file.cases.some((c) => c.kind === "receipt")).toBe(true);
  });

  it("passes a correct extraction and lists each wrong field", () => {
    const good = extraction({
      intent: "RECORD_SALE",
      customerName: "abebe",
      items: [item("Cement bag", 3)],
      onCredit: true,
      dueDate: "2026-12-04",
    });
    expect(scoreExtraction(saleCase, good)).toMatchObject({ intentOk: true, fieldsOk: true });

    const bad = { ...good, dueDate: "2026-12-05", items: [item("Cement bag", 30)] };
    expect(scoreExtraction(saleCase, bad).failures).toEqual([
      "dueDate 2026-12-05 != 2026-12-04",
      "cement qty 30 != 3",
    ]);
  });

  it("scores receipts", () => {
    const result = scoreReceipt(
      {
        id: "r",
        kind: "receipt",
        lines: ["x"],
        expected: { isReceipt: true, merchant: "Kality", total: 13000 },
      },
      {
        isReceipt: true,
        merchant: "KALITY BUILDING",
        date: null,
        items: [],
        total: 1300,
        confidence: 1,
      },
    );
    expect(result).toMatchObject({
      intentOk: true,
      fieldsOk: false,
      failures: ["total 1300 != 13000"],
    });
  });

  it("summarizes accuracy per intent", () => {
    const rows = summarize([
      { id: "a", label: "RECORD_SALE", intentOk: true, fieldsOk: true, failures: [] },
      { id: "b", label: "RECORD_SALE", intentOk: true, fieldsOk: false, failures: ["x"] },
      { id: "c", label: "HELP", intentOk: false, fieldsOk: false, failures: ["y"] },
    ]);
    expect(rows).toEqual([
      { label: "HELP", cases: 1, intentAccuracy: 0, fieldAccuracy: 0 },
      { label: "RECORD_SALE", cases: 2, intentAccuracy: 1, fieldAccuracy: 0.5 },
      { label: "ALL", cases: 3, intentAccuracy: 2 / 3, fieldAccuracy: 1 / 3 },
    ]);
    expect(formatSummary(rows)).toContain("RECORD_SALE          2   100%    50%");
  });
});
