import { z } from "zod";

/** Per-user conversation state stored in TelegramUser.state. Invalid data resets to {}. */
const stockOpSchema = z.object({
  productId: z.string().nullable(),
  name: z.string().max(120),
  mode: z.enum(["set", "add"]),
  quantity: z.number().int().positive(),
});

export const conversationStateSchema = z.object({
  /** Original message awaiting the answer to a clarifying question. */
  clarify: z.object({ text: z.string().max(2000), source: z.enum(["TEXT", "VOICE"]) }).optional(),
  /** Draft the user asked to edit; the next entry replaces it. */
  editing: z.object({ draftId: z.string(), chatId: z.string(), messageId: z.number() }).optional(),
  /** Stock update waiting for Confirm. `nonce` ties it to the buttons that were sent. */
  pendingStock: z.object({ nonce: z.string(), ops: z.array(stockOpSchema).max(30) }).optional(),
  /** Pending "delete my data" confirmation. */
  pendingDelete: z.object({ nonce: z.string() }).optional(),
});

export type ConversationState = z.infer<typeof conversationStateSchema>;

export function parseState(raw: unknown): ConversationState {
  const parsed = conversationStateSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : {};
}
