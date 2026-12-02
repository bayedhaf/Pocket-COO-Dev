import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";

interface Tokens {
  a: string[];
  b: string[];
}

const TOKENS = "e2e/.tokens.json";
export const TOKEN_COUNTER = "e2e/.tokens-used.json";

/**
 * Next unused one-time login token for a shop (written by e2e/seed.ts). The counter
 * lives in a file because each spec file loads this module afresh (workers = 1).
 */
export function nextToken(shop: "a" | "b"): string {
  const tokens = JSON.parse(readFileSync(TOKENS, "utf8")) as Tokens;
  const used = existsSync(TOKEN_COUNTER)
    ? (JSON.parse(readFileSync(TOKEN_COUNTER, "utf8")) as Record<"a" | "b", number>)
    : { a: 0, b: 0 };
  const token = tokens[shop][used[shop]];
  if (!token) throw new Error(`out of e2e tokens for shop ${shop}`);
  writeFileSync(TOKEN_COUNTER, JSON.stringify({ ...used, [shop]: used[shop] + 1 }));
  return token;
}

export async function signIn(page: Page, shop: "a" | "b" = "a"): Promise<void> {
  await page.goto(`/auth/magic?token=${nextToken(shop)}`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
}
