import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { E2E_ENV } from "../playwright.config";
import { TOKEN_COUNTER } from "./helpers";

/** Migrates and seeds the test database, writes login tokens and resets the token counter. */
export default function globalSetup(): void {
  const env = { ...process.env, ...E2E_ENV };
  if (!env.DATABASE_URL.includes("test")) throw new Error("e2e must use a test database");
  execSync("pnpm prisma migrate deploy", { stdio: "inherit", env });
  execSync("pnpm exec tsx e2e/seed.ts", { stdio: "inherit", env });
  writeFileSync(TOKEN_COUNTER, JSON.stringify({ a: 0, b: 0 }));
}
