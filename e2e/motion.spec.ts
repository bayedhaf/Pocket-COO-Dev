import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

/** Opacity of each chat demo message at this moment. */
async function demoOpacities(page: import("@playwright/test").Page): Promise<number[]> {
  return page
    .locator("[data-chat-demo] > *")
    .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
}

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the chat demo shows its finished conversation immediately", async ({ page }) => {
    await page.goto("/");
    expect(await demoOpacities(page)).toEqual([1, 1, 1, 1]);
    const anims = await page
      .locator("[data-chat-demo] > *")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).animationName));
    expect(anims).toEqual(["none", "none", "none", "none"]);
  });

  test("CountUp shows the final number, not a count from zero", async ({ page }) => {
    await signIn(page);
    const groups = page.getByRole("article", { name: "Sales today" }).locator("[data-count-group]");
    const values = await groups.evaluateAll((els) =>
      els.map((el) => ({
        current: getComputedStyle(el).getPropertyValue("--n").trim(),
        final: (el as HTMLElement).style.getPropertyValue("--to"),
        animation: getComputedStyle(el).animationName,
      })),
    );
    expect(values).toEqual([
      { current: "4", final: "4", animation: "none" },
      { current: "500", final: "500", animation: "none" },
    ]);
  });
});

test("with motion, the chat demo starts empty and plays in order", async ({ page }) => {
  await page.goto("/");
  const start = await demoOpacities(page);
  expect(start.at(-1)).toBeLessThan(1);
  await expect.poll(() => demoOpacities(page), { timeout: 8_000 }).toEqual([1, 1, 1, 1]);
});
