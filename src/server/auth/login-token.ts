import { createHash, randomBytes } from "node:crypto";
import type { ScopedDb } from "@/server/db/scoped";

export const LOGIN_TOKEN_TTL_MS = 15 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Creates a one-time login link for the shop's dashboard. Only the hash is stored. */
export async function createLoginLink(db: ScopedDb, appUrl: string, now: Date): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.loginToken.create({
    data: {
      shopId: db.shopId,
      tokenHash: hashToken(token),
      expiresAt: new Date(now.getTime() + LOGIN_TOKEN_TTL_MS),
    },
  });
  const url = new URL("/auth/magic", appUrl);
  url.searchParams.set("token", token);
  return url.toString();
}
