// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CountUp, countTokens } from "./count-up";

describe("countTokens", () => {
  it("animates integer digit groups and keeps everything else static", () => {
    expect(countTokens("4,500.50 Br")).toEqual([
      { kind: "group", value: 4, pad: false },
      { kind: "text", text: "," },
      { kind: "group", value: 500, pad: true },
      { kind: "text", text: "." },
      { kind: "text", text: "50" },
      { kind: "text", text: " Br" },
    ]);
    expect(countTokens("-1,005 Br")).toEqual([
      { kind: "text", text: "-" },
      { kind: "group", value: 1, pad: false },
      { kind: "text", text: "," },
      { kind: "group", value: 5, pad: true },
      { kind: "text", text: " Br" },
    ]);
  });
});

describe("<CountUp>", () => {
  it("always carries the final value: as text for screen readers and as each group's end state", () => {
    const { container, getByText } = render(<CountUp text="12,345 Br" />);
    expect(getByText("12,345 Br")).toHaveProperty("className", "sr-only");
    const groups = [...container.querySelectorAll<HTMLElement>("[data-count-group]")];
    // The counter's resting value is --to; animation only plays from 0 towards it, so with
    // reduced motion (animation: none) or no @property support the final number shows.
    expect(groups.map((g) => g.style.getPropertyValue("--to"))).toEqual(["12", "345"]);
    expect(groups.map((g) => g.className)).toEqual(["count-group", "count-group pad3"]);
    expect(container.querySelector("[aria-hidden='true']")?.getAttribute("data-final")).toBe(
      "12,345 Br",
    );
  });
});
