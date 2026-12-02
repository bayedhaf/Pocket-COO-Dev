import { afterEach, describe, expect, it } from "vitest";
import { getEnv, resetEnvCache } from "./env";

describe("getEnv", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
    resetEnvCache();
  });

  it("parses valid env and applies defaults", () => {
    resetEnvCache();
    const env = getEnv();
    expect(env.DEFAULT_CURRENCY).toBe("ETB");
    expect(env.AI_DAILY_CALL_CAP).toBe(300);
  });

  it("lists every invalid variable", () => {
    resetEnvCache();
    delete process.env.GEMINI_API_KEY;
    process.env.TELEGRAM_WEBHOOK_SECRET = "bad secret!";
    expect(() => getEnv()).toThrow(/GEMINI_API_KEY[\s\S]*TELEGRAM_WEBHOOK_SECRET/);
  });

  it("treats empty strings as unset", () => {
    resetEnvCache();
    process.env.GEMINI_MODEL_FAST = "";
    expect(getEnv().GEMINI_MODEL_FAST).toBeUndefined();
  });

  it("rejects local APP_URL values in production", () => {
    resetEnvCache();
    process.env = { ...process.env, NODE_ENV: "production", APP_URL: "http://localhost:3000" };
    expect(() => getEnv()).toThrow(/APP_URL: must use an HTTPS, non-local URL in production/);
  });

  it("accepts a public HTTPS APP_URL in production", () => {
    resetEnvCache();
    process.env = {
      ...process.env,
      NODE_ENV: "production",
      APP_URL: "https://pocket-coo-dev.vercel.app/",
    };
    expect(getEnv().APP_URL).toBe("https://pocket-coo-dev.vercel.app/");
  });
});
