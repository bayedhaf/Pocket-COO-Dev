import { expect, test } from "@playwright/test";
import { E2E_ENV } from "../playwright.config";
import { signIn } from "./helpers";

test("shop A's session never shows shop B's data", async ({ page, request }) => {
  await signIn(page, "a");
  for (const path of [
    "/dashboard",
    "/dashboard/transactions?status=all",
    "/dashboard/customers",
    "/dashboard/debts",
  ]) {
    await page.goto(path);
    await expect(page.locator("body")).not.toContainText("Bekele");
    await expect(page.locator("body")).not.toContainText("7,777");
  }
  const csv = await page.request.get("/api/export/transactions?status=all");
  expect(await csv.text()).not.toContain("Bravo only");

  const anonymous = await request.get("/api/export/transactions");
  expect(anonymous.status()).toBe(401);
});

test("the webhook rejects requests without the secret header", async ({ request }) => {
  const update = {
    update_id: 1,
    message: { message_id: 1, chat: { id: 1, type: "private" }, date: 0, text: "hi" },
  };
  expect((await request.post("/api/telegram/webhook", { data: update })).status()).toBe(401);
  const wrong = await request.post("/api/telegram/webhook", {
    data: update,
    headers: { "x-telegram-bot-api-secret-token": "not_the_secret_value" },
  });
  expect(wrong.status()).toBe(401);
});

test("cron endpoints need the cron secret", async ({ request }) => {
  expect((await request.get("/api/cron/reminders")).status()).toBe(401);
  expect(
    (
      await request.get("/api/cron/weekly-report", { headers: { authorization: "Bearer nope" } })
    ).status(),
  ).toBe(401);
  const ok = await request.get("/api/cron/weekly-report", {
    headers: { authorization: `Bearer ${E2E_ENV.CRON_SECRET}` },
  });
  expect(ok.status()).toBe(200);
});

test("health check reports the database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "ok", database: true });
});
