import { describe, expect, it } from "vitest";
import { SESSION_TTL_MS, createSessionToken, verifySessionToken } from "./session-token";

const secret = "s".repeat(40);
const now = new Date("2026-12-01T10:00:00Z");

describe("session tokens", () => {
  it("round-trips a valid token", () => {
    const token = createSessionToken("shop_1", secret, now);
    expect(verifySessionToken(token, secret, now)).toEqual({
      shopId: "shop_1",
      exp: now.getTime() + SESSION_TTL_MS,
    });
  });

  it("rejects tampering, wrong secrets and expiry", () => {
    const token = createSessionToken("shop_1", secret, now);
    const [data, sig] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ shopId: "shop_2", exp: Date.now() * 2 })).toString(
      "base64url",
    );
    expect(verifySessionToken(`${forged}.${sig}`, secret, now)).toBeNull();
    expect(verifySessionToken(`${data}.${sig}x`, secret, now)).toBeNull();
    expect(verifySessionToken(token, "t".repeat(40), now)).toBeNull();
    expect(
      verifySessionToken(token, secret, new Date(now.getTime() + SESSION_TTL_MS + 1)),
    ).toBeNull();
    expect(verifySessionToken(undefined, secret, now)).toBeNull();
    expect(verifySessionToken("garbage", secret, now)).toBeNull();
  });
});
