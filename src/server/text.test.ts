import { describe, expect, it } from "vitest";
import { displayName, nameKey, publicCode } from "./text";

describe("text helpers", () => {
  it("normalises names for matching and display", () => {
    expect(nameKey("  Abebe   Kebede ")).toBe("abebe kebede");
    expect(displayName("  abebe   kebede ")).toBe("Abebe kebede");
  });

  it("makes short public codes", () => {
    expect(publicCode()).toMatch(/^[a-z2-9]{8}$/);
  });
});
