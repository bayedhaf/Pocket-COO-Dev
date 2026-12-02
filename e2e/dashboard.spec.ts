import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

test("overview shows this week's numbers, debts and low stock", async ({ page }) => {
  await signIn(page);
  await expect(page.getByText("Sales this week")).toBeVisible();
  await expect(page.getByText("4,500 Br").first()).toBeVisible();
  await expect(page.getByText("1 customer · 1 overdue")).toBeVisible();
  await expect(page.getByText("4 left · reorder at 10")).toBeVisible();
  await page.getByText("Show as table").click();
  await expect(
    page
      .getByRole("cell", { name: "Week of" })
      .or(page.getByRole("columnheader", { name: "Week of" })),
  ).toBeVisible();
});

test("transactions can be filtered and exported as CSV", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Transactions" }).click();
  await expect(page.getByRole("cell", { name: "3 × Cement bag" })).toBeVisible();
  await page.getByLabel("Type").selectOption("EXPENSE");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/type=EXPENSE/);
  await expect(page.getByRole("cell", { name: "Transport" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "3 × Cement bag" })).toHaveCount(0);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Export CSV" }).click(),
  ]);
  const csv = await (await download.createReadStream()).toArray();
  const text = Buffer.concat(csv).toString("utf8");
  expect(text).toContain('"date","type","status","customer","items","description","amount_ETB"');
  expect(text).toContain('"EXPENSE","confirmed","","","Transport","800.00"');
  expect(text).not.toContain("SALE");
});

test("settings validate input and save", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Settings" }).click();
  // Skip the browser's own min/max check so the server-side validation is what is tested.
  await page.locator("form", { has: page.getByLabel("Business name") }).evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
  await page.getByLabel("Days between reminders").fill("0");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Please fix the highlighted fields.")).toBeVisible();
  await page.getByLabel("Days between reminders").fill("5");
  await page.getByLabel("Business name").fill("Alpha Hardware & Co");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Business name")).toHaveValue("Alpha Hardware & Co");
});

test("stock edits save and keyboard focus is visible", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Stock" }).click();
  await page.getByLabel("Reorder level for Cement bag").fill("3");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Low")).toHaveCount(0);

  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toBeVisible();
});

test("marking a debt paid removes it from the list", async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Debts" }).click();
  await expect(page.getByText("Overdue")).toBeVisible();
  await page.getByRole("button", { name: /Mark Abebe's debt of 4,500 Br as paid/ }).click();
  await expect(page.getByText("Nobody owes you money")).toBeVisible();
  await page.getByRole("link", { name: "Customers" }).click();
  await expect(page.getByRole("row", { name: /Abebe/ })).toContainText("—");
});

test("mobile layout shows the overview @mobile", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("navigation", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Sales this week")).toBeVisible();
});
