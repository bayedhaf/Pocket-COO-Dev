import type { ScopedDb } from "@/server/db/scoped";
import { AiBudgetExceededError } from "./errors";
import type { AiProvider, ExtractContext, ReplyRequest } from "./schemas";

/**
 * Daily spending cap: each AI call increments the shop's counter for the UTC day and
 * is refused once the cap is reached. The shop's own cap (Settings) overrides the
 * global default from AI_DAILY_CALL_CAP.
 */
export async function consumeAiCall(db: ScopedDb, cap: number, now: Date): Promise<void> {
  const day = now.toISOString().slice(0, 10);
  const usage = await db.aiUsage.upsert({
    where: { shopId_day: { shopId: db.shopId, day } },
    create: { shopId: db.shopId, day, calls: 1 },
    update: { calls: { increment: 1 } },
  });
  if (usage.calls > cap) throw new AiBudgetExceededError();
}

/** Wraps a provider so every call is counted against the shop's daily cap first. */
export function withBudget(
  provider: AiProvider,
  db: ScopedDb,
  cap: number,
  now: () => Date,
): AiProvider {
  const spend = () => consumeAiCall(db, cap, now());
  return {
    async extractEntry(text: string, context: ExtractContext) {
      await spend();
      return provider.extractEntry(text, context);
    },
    async readReceipt(image: Buffer, mimeType: string, context: ExtractContext) {
      await spend();
      return provider.readReceipt(image, mimeType, context);
    },
    async transcribeVoice(audio: Buffer, mimeType: string, context: ExtractContext) {
      await spend();
      return provider.transcribeVoice(audio, mimeType, context);
    },
    async writeReply(request: ReplyRequest) {
      await spend();
      return provider.writeReply(request);
    },
  };
}
