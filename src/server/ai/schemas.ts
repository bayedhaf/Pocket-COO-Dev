import { z } from "zod";

/**
 * Contracts for everything the AI returns. Gemini is asked for exactly these shapes
 * (JSON schema generated from them) and every response is validated again with zod.
 * The AI only extracts what the user said; it never computes totals, balances or stock.
 */
export const INTENTS = [
  "RECORD_SALE",
  "RECORD_EXPENSE",
  "RECORD_PAYMENT",
  "UPDATE_STOCK",
  "QUERY_DEBTS",
  "QUERY_WEEK",
  "QUERY_STOCK",
  "ASK_PRICE",
  "PLACE_ORDER",
  "HELP",
  "UNKNOWN",
] as const;

export const intentSchema = z.enum(INTENTS);
export type Intent = z.infer<typeof intentSchema>;

const amount = z.number().nonnegative().max(21_000_000);

export const extractedItemSchema = z.object({
  name: z.string().min(1).max(120).describe("Product or service name as the user said it"),
  quantity: z.number().int().min(1).max(1_000_000).nullable().describe("Whole units, or null"),
  unitPrice: amount.nullable().describe("Price per unit if the user stated it, else null"),
  lineTotal: amount.nullable().describe("Total for this line if the user stated it, else null"),
});

export const extractionSchema = z.object({
  intent: intentSchema,
  customerName: z
    .string()
    .max(80)
    .nullable()
    .describe("Customer's name exactly as written, or null"),
  items: z.array(extractedItemSchema).max(30),
  amount: amount.nullable().describe("A single total amount the user stated, or null"),
  amountPaidNow: amount
    .nullable()
    .describe("For sales: amount paid immediately when part is on credit, else null"),
  onCredit: z.boolean().describe("True when the customer will pay later / owes money"),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .describe("Due date as YYYY-MM-DD resolved from today's date, or null"),
  description: z.string().max(200).nullable().describe("Short note, e.g. what an expense was for"),
  stockMode: z
    .enum(["set", "add"])
    .nullable()
    .describe("UPDATE_STOCK only: 'set' = new count, 'add' = received more"),
  confidence: z.number().min(0).max(1),
  missingFields: z.array(z.string().max(40)).max(10),
  clarifyingQuestion: z
    .string()
    .max(200)
    .nullable()
    .describe("One short question when something required is missing or unclear"),
});

export type Extraction = z.infer<typeof extractionSchema>;
export type ExtractedItem = z.infer<typeof extractedItemSchema>;

export const receiptSchema = z.object({
  isReceipt: z.boolean(),
  merchant: z.string().max(120).nullable(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  items: z.array(extractedItemSchema).max(50),
  total: amount.nullable().describe("The total printed on the receipt"),
  confidence: z.number().min(0).max(1),
});

export type ReceiptExtraction = z.infer<typeof receiptSchema>;

export const voiceSchema = z.object({
  transcript: z.string().max(4000),
  extraction: extractionSchema,
});

export type VoiceExtraction = z.infer<typeof voiceSchema>;

export interface ExtractContext {
  /** Today's date in the shop's view, YYYY-MM-DD, plus weekday name for "Friday" etc. */
  today: string;
  weekday: string;
  currency: string;
  language: string;
  role: "OWNER" | "CUSTOMER";
  knownCustomers: string[];
  knownProducts: string[];
}

/** Facts a reply is written from. Numbers are already formatted by code. */
export interface ReplyRequest {
  language: string;
  topic: "weekly_summary" | "stock_answer" | "debts_answer";
  facts: Record<string, string>;
  fallback: string;
}

/** Swappable AI backend. Gemini implements it; tests use a fake. */
export interface AiProvider {
  extractEntry(text: string, context: ExtractContext): Promise<Extraction>;
  readReceipt(image: Buffer, mimeType: string, context: ExtractContext): Promise<ReceiptExtraction>;
  transcribeVoice(
    audio: Buffer,
    mimeType: string,
    context: ExtractContext,
  ): Promise<VoiceExtraction>;
  writeReply(request: ReplyRequest): Promise<string>;
}
