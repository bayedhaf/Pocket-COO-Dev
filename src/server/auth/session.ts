import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { scopedDb, type ScopedDb } from "@/server/db/scoped";
import { getEnv } from "@/server/env";
import { shopExists } from "@/server/system/login";
import { SESSION_TTL_MS, createSessionToken, verifySessionToken } from "./session-token";

const COOKIE = "pcoo_session";

export async function startSession(shopId: string): Promise<void> {
  const env = getEnv();
  (await cookies()).set(COOKIE, createSessionToken(shopId, env.SESSION_SECRET, new Date()), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** The signed-in shop, or null. */
export async function getSessionShopId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  const payload = verifySessionToken(token, getEnv().SESSION_SECRET, new Date());
  if (!payload || !(await shopExists(payload.shopId))) return null;
  return payload.shopId;
}

/** For dashboard pages and actions: the shop-scoped DB, or a redirect to /login. */
export async function requireShopDb(): Promise<ScopedDb> {
  const shopId = await getSessionShopId();
  if (!shopId) redirect("/login");
  return scopedDb(shopId);
}
