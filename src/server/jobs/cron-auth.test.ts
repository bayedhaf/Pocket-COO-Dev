import { describe, expect, it } from "vitest";
import { isAuthorizedCron } from "./cron-auth";

const req = (auth?: string) =>
  new Request("http://x/api/cron/reminders", { headers: auth ? { authorization: auth } : {} });

describe("isAuthorizedCron", () => {
  it("accepts only the exact bearer secret", () => {
    expect(isAuthorizedCron(req("Bearer secret-1234567890"), "secret-1234567890")).toBe(true);
    expect(isAuthorizedCron(req("Bearer wrong"), "secret-1234567890")).toBe(false);
    expect(isAuthorizedCron(req("secret-1234567890"), "secret-1234567890")).toBe(false);
    expect(isAuthorizedCron(req(), "secret-1234567890")).toBe(false);
  });
});
