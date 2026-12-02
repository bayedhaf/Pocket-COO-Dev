import { expect, test } from "@playwright/test";

test("landing page renders with Telegram and login links @mobile", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/run your business from a chat message/i);
  await expect(
    page.getByRole("heading", { level: 1, name: "Run your business from a chat message" }),
  ).toBeVisible();
  // The page is static, so the bot username is the one present at build time.
  await expect(page.getByRole("link", { name: "Open in Telegram" }).first()).toHaveAttribute(
    "href",
    /^https:\/\/t\.me\/\w+$/,
  );
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  await expect(
    page.getByRole("figure", { name: "Example conversation with Pocket COO" }),
  ).toBeVisible();
  for (const title of [
    "Built for owners everywhere",
    "How it works",
    "Pricing",
    "Frequently asked questions",
    "Join the waitlist",
  ]) {
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
  }
  await expect(page.getByText("[PRICING TEXT]").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /buy|checkout|subscribe/i })).toHaveCount(0);
});

test("see how it works scrolls to the steps", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See how it works" }).click();
  await expect(page).toHaveURL(/#how$/);
});

test("waitlist form validates, then saves", async ({ page }) => {
  await page.goto("/");
  const form = page.locator("#waitlist");
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(form.getByText("Enter your email or phone number.")).toBeVisible();
  await expect(form.getByText("Enter your country.")).toBeVisible();
  await form.getByLabel("Email or phone number").fill("not-a-contact");
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(form.getByText("Enter a valid email address or phone number.")).toBeVisible();
  await expect(form.getByLabel("Email or phone number")).toHaveAttribute("aria-invalid", "true");

  const contact = `owner-${Date.now()}@example.com`;
  await form.getByLabel("Email or phone number").fill(contact);
  await form.getByLabel("Country").fill("[COUNTRY]");
  await form.getByLabel("Preferred language").fill("English");
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(form.getByRole("status")).toHaveText(
    "Thanks! You're on the list. We'll be in touch.",
  );

  // Saved: the same contact again (different case) is recognised as already on the list.
  await page.reload();
  await form.getByLabel("Email or phone number").fill(contact.toUpperCase());
  await form.getByLabel("Country").fill("[COUNTRY]");
  await form.getByLabel("Preferred language").fill("English");
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(form.getByRole("status")).toHaveText("You're already on the list. Thanks!");
});

test("legal pages, 404 and metadata routes", async ({ page, request }) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  await expect(page.getByText("[PRIVACY TEXT]")).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByText("[TERMS TEXT]")).toBeVisible();

  const missing = await page.goto("/no-such-page");
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toMatch(/<loc>https?:\/\/[^<]+\/privacy<\/loc>/);
  expect(sitemap).not.toContain("dashboard");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /dashboard");
  await page.goto("/");
  const ogUrl = await page.locator('meta[property="og:image"]').getAttribute("content");
  const og = await request.get(new URL(ogUrl ?? "", "http://x").pathname);
  expect(og.status()).toBe(200);
  expect(og.headers()["content-type"]).toBe("image/png");
  expect((await request.get("/icon.svg")).status()).toBe(200);
});
