import { describe, expect, it } from "vitest";
import { formatMoney, minorToDecimalString, parseToMinor } from "./money";

describe("parseToMinor", () => {
  it("parses whole numbers and separators without floats", () => {
    expect(parseToMinor("4500", "ETB")).toBe(450000);
    expect(parseToMinor("4,500", "ETB")).toBe(450000);
    expect(parseToMinor(" 12.05 ", "ETB")).toBe(1205);
    expect(parseToMinor("0.1", "USD")).toBe(10);
    expect(parseToMinor(1500, "ETB")).toBe(150000);
  });

  it("rejects invalid, negative, over-precise and too-large values", () => {
    expect(parseToMinor("abc", "ETB")).toBeNull();
    expect(parseToMinor("-5", "ETB")).toBeNull();
    expect(parseToMinor("1.005", "ETB")).toBeNull();
    expect(parseToMinor("99999999999", "ETB")).toBeNull();
  });
});

describe("formatting", () => {
  it("formats minor units for display", () => {
    expect(formatMoney(450000, "ETB")).toBe("4,500 Br");
    expect(formatMoney(450050, "ETB")).toBe("4,500.50 Br");
  });

  it("writes plain decimals for CSV", () => {
    expect(minorToDecimalString(450050, "ETB")).toBe("4500.50");
    expect(minorToDecimalString(-5, "ETB")).toBe("-0.05");
  });
});
