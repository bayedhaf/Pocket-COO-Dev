import { describe, expect, it } from "vitest";
import { replyKeepsFacts } from "./reply-guard";

const facts = {
  sales: "12,000 Br",
  profit: "4,000 Br",
  bestSellers: "Cement bag (4), Rebar (2)",
  lowStock: "none",
};

describe("replyKeepsFacts", () => {
  it("accepts a reply that keeps every number", () => {
    expect(
      replyKeepsFacts(
        "Great week! Sales 12,000 Br, profit 4,000 Br. Cement bag sold 4, rebar 2.",
        facts,
      ),
    ).toBe(true);
  });

  it("rejects a reply that changed or dropped a number", () => {
    expect(replyKeepsFacts("Sales 12,500 Br, profit 4,000 Br, cement 4, rebar 2", facts)).toBe(
      false,
    );
    expect(replyKeepsFacts("Good week, sales 12,000 Br!", facts)).toBe(false);
    expect(replyKeepsFacts("", facts)).toBe(false);
  });
});
