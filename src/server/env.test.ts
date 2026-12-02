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
});
