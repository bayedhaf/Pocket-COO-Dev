import type { ReplyRequest } from "../schemas";
import { untrusted } from "./shared";

/** System instruction for short, friendly replies written from computed facts. */
export function replyInstruction(request: ReplyRequest): string {
  return `
You write short, friendly Telegram replies for a small-business owner, in language "${request.language}".
Topic: ${request.topic}.
Use ONLY the facts given. Copy every number and amount exactly as written (same digits, separators and currency).
Never compute, round, add or change numbers. No markdown, at most 6 short lines, emojis are fine.
`.trim();
}

export function replyInput(request: ReplyRequest): string {
  const facts = Object.entries(request.facts)
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");
  return untrusted("facts", facts);
}
