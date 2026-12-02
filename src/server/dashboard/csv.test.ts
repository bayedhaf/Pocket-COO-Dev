import { describe, expect, it } from "vitest";
import { parseTransactionFilters } from "./filters";
import { csvCell, transactionsCsv } from "./csv";

describe("csv export", () => {
  it("escapes quotes and blocks formula injection", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("-5")).toBe('"\'-5"');
  });

  it("writes a header and decimal amounts", () => {
    const csv = transactionsCsv(
      [
        {
          date: "2026-12-01",
          type: "SALE",
          status: "confirmed",
          customer: "Abebe",
          items: "3 × Cement bag",
          description: "",
          amountMinor: 450000,
        },
      ],
      "ETB",
    );
    expect(csv).toBe(
      '"date","type","status","customer","items","description","amount_ETB"\r\n' +
        '"2026-12-01","SALE","confirmed","Abebe","3 × Cement bag","","4500.00"\r\n',
    );
  });
});

describe("transaction filters", () => {
  it("keeps valid filters and drops junk", () => {
    expect(
      parseTransactionFilters({
        type: "SALE",
        from: "2026-11-01",
        to: "bad",
        status: ["draft", "x"],
      }),
    ).toEqual({
      type: "SALE",
      from: "2026-11-01",
      to: undefined,
      status: "draft",
    });
    expect(parseTransactionFilters({ type: "DROP TABLE" })).toEqual({
      status: "confirmed",
      type: undefined,
      from: undefined,
      to: undefined,
    });
  });
});
