import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";

/**
 * Inbound update bookkeeping. MessageLog is the only table holding raw user input.
 * The unique telegramUpdateId makes Telegram's retries harmless.
 */
export interface InboundRecord {
  updateId: number;
  telegramUserId: number | null;
  kind: string;
  rawInput: string | null;
}

/** Stores the update. Returns false when this update id was already received. */
export async function recordInboundUpdate(record: InboundRecord): Promise<boolean> {
  try {
    await prisma.messageLog.create({
      data: {
        direction: "IN",
        telegramUpdateId: BigInt(record.updateId),
        telegramUserId: record.telegramUserId === null ? null : BigInt(record.telegramUserId),
        kind: record.kind,
        rawInput: record.rawInput?.slice(0, 4000) ?? null,
      },
    });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return false;
    }
    throw error;
  }
}

/** How many updates this Telegram user sent since `since` (webhook rate limit). */
export async function countRecentUpdates(telegramUserId: number, since: Date): Promise<number> {
  return prisma.messageLog.count({
    where: { telegramUserId: BigInt(telegramUserId), direction: "IN", createdAt: { gte: since } },
  });
}

/** Links the log row to its shop and marks it processed. */
export async function markUpdateProcessed(updateId: number, shopId: string | null): Promise<void> {
  await prisma.messageLog.updateMany({
    where: { telegramUpdateId: BigInt(updateId) },
    data: { processedAt: new Date(), ...(shopId ? { shopId } : {}) },
  });
}

/** Keeps a voice note's transcript with its raw input (MessageLog only). */
export async function appendTranscript(updateId: number, transcript: string): Promise<void> {
  await prisma.messageLog.updateMany({
    where: { telegramUpdateId: BigInt(updateId) },
    data: { rawInput: `[voice transcript] ${transcript}`.slice(0, 4000) },
  });
}
