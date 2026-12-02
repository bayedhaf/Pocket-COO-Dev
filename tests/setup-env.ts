/** Safe, fake values so modules that read env can load in tests. Never real secrets. */
const defaults: Record<string, string> = {
  NODE_ENV: "test",
  GEMINI_API_KEY: "test-key",
  GEMINI_MODEL: "test-model",
  TELEGRAM_BOT_TOKEN: "123456:TEST-token",
  TELEGRAM_BOT_USERNAME: "pocket_coo_test_bot",
  TELEGRAM_WEBHOOK_SECRET: "test_webhook_secret_123",
  APP_URL: "http://localhost:3000",
  SESSION_SECRET: "test-session-secret-at-least-32-chars-long",
  CRON_SECRET: "test-cron-secret-1234",
  LOG_LEVEL: "error",
};

for (const [key, value] of Object.entries(defaults)) {
  process.env[key] ??= value;
}

// Tests always use the test database, never whatever DATABASE_URL the shell has.
process.env.DATABASE_URL = testDatabaseUrl();

export function testDatabaseUrl(): string {
  return process.env.TEST_DATABASE_URL ?? "postgresql://pocket:pocket@localhost:5433/pocket_test";
}
