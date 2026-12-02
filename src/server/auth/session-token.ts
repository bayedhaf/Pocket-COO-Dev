import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** Signed session token: base64url(JSON payload) + "." + HMAC-SHA256. Pure, unit tested. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const payloadSchema = z.object({ shopId: z.string().min(1), exp: z.number().int() });
export type SessionPayload = z.infer<typeof payloadSchema>;

function sign(data: string, secret: string): string {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function createSessionToken(shopId: string, secret: string, now: Date): string {
  const payload: SessionPayload = { shopId, exp: now.getTime() + SESSION_TTL_MS };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data, secret)}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  now: Date,
): SessionPayload | null {
  if (!token) return null;
  const [data, signature, extra] = token.split(".");
  if (!data || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(data, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = payloadSchema.parse(
      JSON.parse(Buffer.from(data, "base64url").toString("utf8")),
    );
    return payload.exp > now.getTime() ? payload : null;
  } catch {
    return null;
  }
}
