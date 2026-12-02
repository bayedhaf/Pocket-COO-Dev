import { expect, test } from "@playwright/test";
import { nextToken, signIn } from "./helpers";

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/dashboard/debts");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to Pocket COO" })).toBeVisible();
});

test("a login link signs in once and cannot be reused", async ({ page, context }) => {
  const token = nextToken("a");
  await page.goto(`/auth/magic?token=${token}`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();

  await context.clearCookies();
  await page.goto(`/auth/magic?token=${token}`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login\?error=link/);
  await expect(page.getByText("expired or was already used")).toBeVisible();
});

test("signing out ends the session", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("a forged session cookie is rejected", async ({ page, context }) => {
  await context.addCookies([
    { name: "pcoo_session", value: "eyJzaG9wSWQiOiJ4In0.forged", url: "http://localhost:3100" },
  ]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});
