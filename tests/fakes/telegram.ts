import type { InlineKeyboard, TelegramSender } from "@/server/telegram/types";

export interface SentMessage {
  chatId: string;
  messageId: number;
  text: string;
  keyboard?: InlineKeyboard;
}

/** Records everything the bot sends instead of calling Telegram. */
export class FakeTelegram implements TelegramSender {
  sent: SentMessage[] = [];
  edits: Array<{ chatId: string; messageId: number; text: string; keyboard?: InlineKeyboard }> = [];
  answers: Array<{ id: string; text?: string }> = [];
  files = new Map<string, { data: Buffer; filePath: string }>();
  private nextId = 100;

  async sendMessage(chatId: bigint | number, text: string, keyboard?: InlineKeyboard) {
    const messageId = this.nextId++;
    this.sent.push({ chatId: String(chatId), messageId, text, keyboard });
    return messageId;
  }

  async editMessage(
    chatId: bigint | number,
    messageId: number,
    text: string,
    keyboard?: InlineKeyboard,
  ) {
    this.edits.push({ chatId: String(chatId), messageId, text, keyboard });
  }

  async answerCallback(id: string, text?: string) {
    this.answers.push({ id, text });
  }

  async downloadFile(fileId: string) {
    const file = this.files.get(fileId);
    if (!file) throw new Error(`unknown file ${fileId}`);
    return file;
  }

  last(): SentMessage {
    const message = this.sent.at(-1);
    if (!message) throw new Error("nothing sent");
    return message;
  }

  /** callback_data of the button whose label contains `label` on the last card. */
  button(label: string, message = this.last()): string {
    const button = message.keyboard?.flat().find((b) => b.text.includes(label));
    if (!button || !("callback_data" in button)) throw new Error(`no button ${label}`);
    return button.callback_data;
  }
}
