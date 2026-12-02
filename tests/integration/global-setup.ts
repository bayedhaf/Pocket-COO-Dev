import { execSync } from "node:child_process";

/** Applies migrations to the test database once before the integration suite. */
export default function setup(): void {
  const url =
    process.env.TEST_DATABASE_URL ?? "postgresql://pocket:pocket@localhost:5433/pocket_test";
  execSync("pnpm prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  });
}
