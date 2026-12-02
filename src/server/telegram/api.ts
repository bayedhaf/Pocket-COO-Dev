import { z } from "zod";
import { logger } from "@/server/logger";
import { MAX_DOWNLOAD_BYTES, type InlineKeyboard, type TelegramSender } from "./types";

const apiResponse = z.object({
  ok: z.boolean(),
  result: z.unknown().optional(),
  description: z.string().optional(),
  error_code: z.number().optional(),
  parameters: z.object({ retry_after: z.number().optional() }).optional(),
});

export class TelegramApiError extends Error {
  constructor(
    readonly method: string,
    readonly code: number | undefined,
    description: string | undefined,
  ) {
    super(`Telegram ${method} failed (${code ?? "?"}): ${description ?? "unknown"}`);
    this.name = "TelegramApiError";
  }
}

const sentMessage = z.object({ message_id: z.number() });
const fileInfo = z.object({ file_path: z.string().optional(), file_size: z.number().optional() });

/** Minimal typed Telegram Bot API client using fetch. */
export class TelegramApi implements TelegramSender {
  constructor(
    private readonly token: string,
    private readonly timeoutMs = 10_000,
  ) {}

  async call(method: string, params: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v)),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const body = apiResponse.parse(await response.json());
    if (!body.ok) throw new TelegramApiError(method, body.error_code, body.description);
    return body.result;
  }

  async sendMessage(chatId: bigint | number, text: string, keyboard?: InlineKeyboard) {
    const result = await this.call("sendMessage", {
      chat_id: chatId,
      text,
      ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    });
    const parsed = sentMessage.safeParse(result);
    return parsed.success ? parsed.data.message_id : null;
  }

  async editMessage(
    chatId: bigint | number,
    messageId: number,
    text: string,
    keyboard?: InlineKeyboard,
  ) {
    try {
      await this.call("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        reply_markup: { inline_keyboard: keyboard ?? [] },
      });
    } catch (error) {
      // "message is not modified" is harmless (e.g. a double tap on a button).
      if (error instanceof TelegramApiError && error.code === 400) {
        logger.debug("telegram_edit_skipped", { method: "editMessageText" });
        return;
      }
      throw error;
    }
  }

  async answerCallback(callbackId: string, text?: string) {
    await this.call("answerCallbackQuery", { callback_query_id: callbackId, text });
  }

  async downloadFile(fileId: string) {
    const info = fileInfo.parse(await this.call("getFile", { file_id: fileId }));
    if (!info.file_path) throw new TelegramApiError("getFile", undefined, "no file_path");
    if ((info.file_size ?? 0) > MAX_DOWNLOAD_BYTES) {
      throw new TelegramApiError("getFile", 413, "file too large");
    }
    const response = await fetch(
      `https://api.telegram.org/file/bot${this.token}/${info.file_path}`,
      {
        signal: AbortSignal.timeout(this.timeoutMs * 3),
      },
    );
    if (!response.ok)
      throw new TelegramApiError("downloadFile", response.status, "download failed");
    return { data: Buffer.from(await response.arrayBuffer()), filePath: info.file_path };
  }

  async setWebhook(url: string, secretToken: string) {
    return this.call("setWebhook", {
      url,
      secret_token: secretToken,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: false,
      max_connections: 40,
    });
  }

  async getWebhookInfo() {
    return this.call("getWebhookInfo", {});
  }
}
