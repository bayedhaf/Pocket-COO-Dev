import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extraction, item } from "../fakes/ai";
import { BotHarness } from "./bot-harness";
import { resetDatabase } from "./db";

/** Logs must never contain message text, names, phone numbers or amounts tied to names. */
describe("log privacy", () => {
  const lines: string[] = [];

  beforeEach(async () => {
    await resetDatabase();
    lines.length = 0;
    process.env.LOG_LEVEL = "debug";
    for (const method of ["log", "warn", "error"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(" "));
      });
    }
  });

  afterEach(() => {
    process.env.LOG_LEVEL = "error";
    vi.restoreAllMocks();
  });

  it("logs a whole conversation without personal data", async () => {
    const bot = new BotHarness();
    await bot.onboard(5001, "Secret Shop Name");
    bot.ai.extractions.push(
      extraction({
        intent: "RECORD_SALE",
        customerName: "Abebe Kebede",
        items: [item("cement", 3, 1500)],
        onCredit: true,
        dueDate: "2026-12-04",
      }),
    );
    await bot.send(5001, "Sold 3 bags of cement to Abebe Kebede +251911234567, he pays Friday");
    await bot.press(5001, bot.tg.button("Confirm"));
    bot.ai.fail = true;
    await bot.send(5001, "Abebe Kebede paid 4500");

    const all = lines.join("\n");
    expect(all.length).toBeGreaterThan(0); // something was logged (the AI failure)
    for (const secret of [
      "Abebe",
      "Kebede",
      "251911234567",
      "4,500",
      "4500",
      "Secret Shop Name",
      "cement",
    ]) {
      expect(all).not.toContain(secret);
    }
  });
});
