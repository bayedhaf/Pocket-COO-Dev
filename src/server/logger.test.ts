import { describe, expect, it } from "vitest";
import { redact } from "./logger";

describe("redact", () => {
  it("drops sensitive keys and phone numbers", () => {
    const out = redact({
      text: "Sold cement to Abebe",
      customerName: "Abebe",
      amountMinor: 450000,
      shopId: "shop_1",
      note: "call +251 911 234 567",
      detail: "call +251 911 234 567 now",
      count: 3,
    });
    expect(out).toEqual({
      text: "[redacted]",
      customerName: "[redacted]",
      amountMinor: "[redacted]",
      shopId: "shop_1",
      note: "[redacted]",
      detail: "call [redacted] now",
      count: 3,
    });
  });
});
