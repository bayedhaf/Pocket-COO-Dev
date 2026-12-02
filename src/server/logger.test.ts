import { describe, expect, it } from "vitest";
import { describeError, redact, scrubText } from "./logger";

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

describe("scrubText", () => {
  it("removes login tokens, query strings and token-like strings from error text", () => {
    const fakeToken = "FAKEtoken0123456789abcdefghijKLMN";
    const telegram = `Bad Request: inline keyboard button URL 'http://localhost:3000/auth/magic?token=${fakeToken}' is invalid`;
    expect(scrubText(telegram)).toBe(
      "Bad Request: inline keyboard button URL 'http://localhost:3000/auth/magic?[redacted]' is invalid",
    );
    expect(scrubText(`secret ${fakeToken} leaked`)).toBe("secret [redacted] leaked");
    expect(describeError(new Error("call +251 900 000 000"))).toEqual({
      errorType: "Error",
      errorDetail: "call [redacted]",
    });
  });
});
