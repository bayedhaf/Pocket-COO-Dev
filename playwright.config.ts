import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ?? "postgresql://pocket:pocket@localhost:5433/pocket_test";

/** Fake, non-secret values: e2e never talks to Telegram or Gemini. */
export const E2E_ENV = {
  NODE_ENV: "production" as const,
  DATABASE_URL: testDatabaseUrl,
  DIRECT_URL: testDatabaseUrl,
  GEMINI_API_KEY: "e2e-fake-key",
  GEMINI_MODEL: "e2e-fake-model",
  TELEGRAM_BOT_TOKEN: "123456:E2E-fake-token",
  TELEGRAM_BOT_USERNAME: "pocket_coo_e2e_bot",
  TELEGRAM_WEBHOOK_SECRET: "e2e_webhook_secret_123",
  APP_URL: `http://localhost:${PORT}`,
  SESSION_SECRET: "e2e-session-secret-0123456789abcdef0123",
  CRON_SECRET: "e2e-cron-secret-123456",
  LOG_LEVEL: "error",
};

/**
 * End-to-end tests run against a production build (`pnpm build` first) on port 3100,
 * using the TEST database, which global setup migrates and seeds.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // Optional: PW_CHANNEL=chrome uses an installed Google Chrome instead of the bundled build.
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `pnpm start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: E2E_ENV,
  },
});
