import { z } from "zod";

/**
 * The subset of the Telegram Bot API Update object that Pocket COO uses.
 * Unknown fields are ignored; unknown update kinds parse but are skipped.
 */
const user = z.object({
  id: z.number().int(),
  is_bot: z.boolean().optional(),
  first_name: z.string().optional(),
  language_code: z.string().optional(),
});

const chat = z.object({ id: z.number().int(), type: z.string() });

const photoSize = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  width: z.number(),
  height: z.number(),
  file_size: z.number().optional(),
});

const voice = z.object({
  file_id: z.string(),
  file_unique_id: z.string(),
  duration: z.number(),
  mime_type: z.string().optional(),
  file_size: z.number().optional(),
});

export const messageSchema = z.object({
  message_id: z.number().int(),
  from: user.optional(),
  chat,
  date: z.number(),
  text: z.string().optional(),
  caption: z.string().optional(),
  photo: z.array(photoSize).optional(),
  voice: voice.optional(),
});

export const callbackQuerySchema = z.object({
  id: z.string(),
  from: user,
  message: z.object({ message_id: z.number().int(), chat }).optional(),
  data: z.string().optional(),
});

export const updateSchema = z.object({
  update_id: z.number().int(),
  message: messageSchema.optional(),
  callback_query: callbackQuerySchema.optional(),
});

export type TelegramUpdate = z.infer<typeof updateSchema>;
export type TelegramMessage = z.infer<typeof messageSchema>;
export type TelegramCallbackQuery = z.infer<typeof callbackQuerySchema>;
export type PhotoSize = z.infer<typeof photoSize>;

export type InlineButton = { text: string; callback_data: string } | { text: string; url: string };
export type InlineKeyboard = InlineButton[][];

/** What the bot needs from Telegram. The real client and the test fake both implement it. */
export interface TelegramSender {
  sendMessage(
    chatId: bigint | number,
    text: string,
    keyboard?: InlineKeyboard,
  ): Promise<number | null>;
  editMessage(
    chatId: bigint | number,
    messageId: number,
    text: string,
    keyboard?: InlineKeyboard,
  ): Promise<void>;
  answerCallback(callbackId: string, text?: string): Promise<void>;
  downloadFile(fileId: string): Promise<{ data: Buffer; filePath: string }>;
}

/** Bots may download files up to 20 MB (Bot API getFile limit). */
export const MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;
