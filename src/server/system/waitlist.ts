import { createHmac } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import type { WaitlistInput } from "@/server/waitlist/schema";

/** At most this many sign-ups per IP address per hour. */
export const WAITLIST_LIMIT_PER_HOUR = 5;

/** Salted hash of the client IP: enough to rate limit, useless for tracking people. */
export function hashIp(ip: string, salt: string): string {
  return createHmac("sha256", salt).update(ip).digest("hex");
}

export type JoinResult = "saved" | "already_joined" | "rate_limited";

export async function joinWaitlist(
  input: WaitlistInput,
  ipHash: string,
  now: Date,
): Promise<JoinResult> {
  const since = new Date(now.getTime() - 60 * 60 * 1000);
  const recent = await prisma.waitlist.count({ where: { ipHash, createdAt: { gte: since } } });
  if (recent >= WAITLIST_LIMIT_PER_HOUR) return "rate_limited";
  try {
    await prisma.waitlist.create({ data: { ...input, ipHash, createdAt: now } });
    return "saved";
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return "already_joined";
    }
    throw error;
  }
}
