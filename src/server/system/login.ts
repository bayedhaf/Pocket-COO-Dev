import { hashToken } from "@/server/auth/login-token";
import { prisma } from "@/server/db/client";

/**
 * Uses up a one-time dashboard login token. Returns the shop id, or null if the token is
 * unknown, expired or already used. The update is conditional, so a token works once.
 */
export async function consumeLoginToken(token: string, now: Date): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const tokenHash = hashToken(token);
  const row = await prisma.loginToken.findUnique({ where: { tokenHash } });
  if (!row || row.usedAt || row.expiresAt <= now) return null;
  const claimed = await prisma.loginToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: now },
  });
  return claimed.count === 1 ? row.shopId : null;
}

/** Session check: the shop must still exist (it disappears after "delete my data"). */
export async function shopExists(shopId: string): Promise<boolean> {
  return (await prisma.shop.count({ where: { id: shopId } })) === 1;
}
