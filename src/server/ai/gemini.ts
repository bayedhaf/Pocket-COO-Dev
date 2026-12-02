import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { logger } from "@/server/logger";
import { AiUnavailableError } from "./errors";
import { extractInput, extractInstruction } from "./prompts/extract";
import { RECEIPT_REQUEST, receiptInstruction } from "./prompts/receipt";
import { replyInput, replyInstruction } from "./prompts/reply";
import { VOICE_REQUEST, voiceInstruction } from "./prompts/voice";
import { withRetry } from "./retry";
import {
  extractionSchema,
  receiptSchema,
  voiceSchema,
  type AiProvider,
  type ExtractContext,
  type ReplyRequest,
} from "./schemas";

// Constraint keywords Gemini's structured output can reject as "too many states".
// zod still enforces every one of them when the response is validated.
const DROPPED_KEYWORDS = new Set([
  "$schema",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "pattern",
  "format",
]);

function slimSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(slimSchema);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(
    Object.entries(node)
      .filter(([key]) => !DROPPED_KEYWORDS.has(key))
      .map(([key, value]) => [key, slimSchema(value)]),
  );
}

/**
 * JSON Schema for Gemini structured output, generated from the zod contract with
 * length/range/pattern constraints removed (they are checked by zod afterwards).
 */
export function jsonSchemaFor(schema: z.ZodType): Record<string, unknown> {
  return slimSchema(z.toJSONSchema(schema)) as Record<string, unknown>;
}

type InputPart =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mime_type: string }
  | { type: "audio"; data: string; mime_type: string };

export interface GeminiOptions {
  apiKey: string;
  model: string;
  fastModel?: string;
  timeoutMs: number;
  maxAttempts?: number;
}

/**
 * Gemini implementation of AiProvider using the Interactions API.
 * - Structured output via `response_format` JSON schema, then validated again with zod.
 * - `store: false`: requests are not kept server-side for conversation state.
 * - Timeouts per attempt and retries with backoff on 429/5xx/network errors.
 */
export class GeminiProvider implements AiProvider {
  private readonly client: GoogleGenAI;

  constructor(private readonly options: GeminiOptions) {
    this.client = new GoogleGenAI({ apiKey: options.apiKey });
  }

  /** One API call, no retry. */
  private async generateOnce(params: {
    model: string;
    instruction: string;
    input: InputPart[];
    schema?: Record<string, unknown>;
    label: string;
  }): Promise<string> {
    const started = Date.now();
    const interaction = await this.client.interactions.create(
      {
        model: params.model,
        system_instruction: params.instruction,
        // The stable v1 Interactions API takes content parts inside a user_input step.
        input: [{ type: "user_input", content: params.input }],
        store: false,
        ...(params.schema
          ? {
              response_format: {
                type: "text",
                mime_type: "application/json",
                schema: params.schema,
              },
            }
          : {}),
      },
      { timeout_ms: this.options.timeoutMs, retries: { strategy: "none" } },
    );
    logger.info("ai_call", {
      op: params.label,
      ms: Date.now() - started,
      inputTokens: interaction.usage?.total_input_tokens,
      outputTokens: interaction.usage?.total_output_tokens,
    });
    const text = interaction.output_text;
    if (!text) throw new AiUnavailableError(`${params.label}: empty response`);
    return text;
  }

  private async structured<T>(
    schema: z.ZodType<T>,
    params: { model: string; instruction: string; input: InputPart[]; label: string },
  ): Promise<T> {
    // Invalid JSON or a schema mismatch is retried like a transient API failure.
    return withRetry(
      async () => {
        const text = await this.generateOnce({ ...params, schema: jsonSchemaFor(schema) });
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch (error) {
          throw new AiUnavailableError(`${params.label}: response was not JSON`, error);
        }
        const result = schema.safeParse(parsed);
        if (!result.success) {
          throw new AiUnavailableError(`${params.label}: response failed validation`, result.error);
        }
        return result.data;
      },
      { attempts: this.options.maxAttempts ?? 3, label: params.label },
    );
  }

  extractEntry(text: string, context: ExtractContext) {
    return this.structured(extractionSchema, {
      model: this.options.model,
      instruction: extractInstruction(context),
      input: [{ type: "text", text: extractInput(text) }],
      label: "extract_entry",
    });
  }

  readReceipt(image: Buffer, mimeType: string, context: ExtractContext) {
    return this.structured(receiptSchema, {
      model: this.options.model,
      instruction: receiptInstruction(context),
      input: [
        { type: "image", data: image.toString("base64"), mime_type: mimeType },
        { type: "text", text: RECEIPT_REQUEST },
      ],
      label: "read_receipt",
    });
  }

  transcribeVoice(audio: Buffer, mimeType: string, context: ExtractContext) {
    // Telegram voice notes are OGG/Opus; "audio/ogg" is a supported Gemini input type,
    // so the file is sent as-is with no conversion.
    return this.structured(voiceSchema, {
      model: this.options.model,
      instruction: voiceInstruction(context),
      input: [
        { type: "audio", data: audio.toString("base64"), mime_type: mimeType },
        { type: "text", text: VOICE_REQUEST },
      ],
      label: "transcribe_voice",
    });
  }

  async writeReply(request: ReplyRequest) {
    // Replies have a template fallback, so one attempt is enough.
    const text = await withRetry(
      () =>
        this.generateOnce({
          model: this.options.fastModel ?? this.options.model,
          instruction: replyInstruction(request),
          input: [{ type: "text", text: replyInput(request) }],
          label: "write_reply",
        }),
      { attempts: 1, label: "write_reply" },
    );
    return text.trim();
  }
}
