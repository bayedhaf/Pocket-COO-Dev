import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDay,
  isValidDueDate,
  localDate,
  startOfLocalDay,
  weekRange,
  weekdayName,
} from "./dates";

describe("dates", () => {
  it("computes the local date in the app timezone", () => {
    // 22:30 UTC on Dec 1 is already Dec 2 in Addis Ababa (UTC+3).
    expect(localDate(new Date("2026-12-01T22:30:00Z"), "Africa/Addis_Ababa")).toBe("2026-12-02");
    expect(localDate(new Date("2026-12-01T20:00:00Z"), "Africa/Addis_Ababa")).toBe("2026-12-01");
  });

  it("does date arithmetic on plain dates", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(weekdayName("2026-12-04")).toBe("Friday");
    expect(formatDay("2026-12-04")).toBe("Fri, Dec 4");
  });

  it("validates due dates", () => {
    expect(isValidDueDate("2026-12-04", "2026-12-01")).toBe(true);
    expect(isValidDueDate("2026-11-30", "2026-12-01")).toBe(false);
    expect(isValidDueDate("2026-02-30", "2026-01-01")).toBe(false);
    expect(isValidDueDate("2028-12-04", "2026-12-01")).toBe(false);
  });

  it("finds the Monday-Sunday week", () => {
    expect(weekRange("2026-12-02")).toEqual({ start: "2026-11-30", end: "2026-12-06" });
    expect(weekRange("2026-12-06")).toEqual({ start: "2026-11-30", end: "2026-12-06" });
  });

  it("converts a local midnight to the UTC instant", () => {
    expect(startOfLocalDay("2026-12-02", "Africa/Addis_Ababa").toISOString()).toBe(
      "2026-12-01T21:00:00.000Z",
    );
  });
});
