import { describe, expect, it } from "vitest";
import { niceMax } from "./chart";

describe("niceMax", () => {
  it("rounds up to a readable value", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(450000)).toBe(500000);
    expect(niceMax(1200)).toBe(2000);
    expect(niceMax(2300)).toBe(2500);
    expect(niceMax(1000)).toBe(1000);
  });
});
