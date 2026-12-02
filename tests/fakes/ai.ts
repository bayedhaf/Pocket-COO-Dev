import { AiUnavailableError } from "@/server/ai/errors";
import type {
  AiProvider,
  ExtractContext,
  Extraction,
  ReceiptExtraction,
  ReplyRequest,
  VoiceExtraction,
} from "@/server/ai/schemas";

export function extraction(partial: Partial<Extraction>): Extraction {
  return {
    intent: "UNKNOWN",
    customerName: null,
    items: [],
    amount: null,
    amountPaidNow: null,
    onCredit: false,
    dueDate: null,
    description: null,
    stockMode: null,
    confidence: 0.95,
    missingFields: [],
    clarifyingQuestion: null,
    ...partial,
  };
}

export function item(name: string, quantity: number | null, unitPrice: number | null = null) {
  return { name, quantity, unitPrice, lineTotal: null };
}

/** Scripted AI: returns whatever the test queued, and records what it was asked. */
export class FakeAi implements AiProvider {
  extractions: Extraction[] = [];
  receipts: ReceiptExtraction[] = [];
  voices: VoiceExtraction[] = [];
  replies: string[] = [];
  fail = false;
  calls: Array<{ op: string; text?: string; context?: ExtractContext }> = [];

  private take<T>(queue: T[], op: string): T {
    if (this.fail) throw new AiUnavailableError("fake outage");
    const next = queue.shift();
    if (!next) throw new Error(`FakeAi: nothing queued for ${op}`);
    return next;
  }

  async extractEntry(text: string, context: ExtractContext) {
    this.calls.push({ op: "extract", text, context });
    return this.take(this.extractions, "extract");
  }

  async readReceipt(_image: Buffer, _mime: string, context: ExtractContext) {
    this.calls.push({ op: "receipt", context });
    return this.take(this.receipts, "receipt");
  }

  async transcribeVoice(_audio: Buffer, _mime: string, context: ExtractContext) {
    this.calls.push({ op: "voice", context });
    return this.take(this.voices, "voice");
  }

  async writeReply(request: ReplyRequest) {
    this.calls.push({ op: "reply" });
    return this.replies.shift() ?? request.fallback;
  }
}
