import type { BotDeps } from "@/server/bot/context";
import { processUpdate } from "@/server/bot/router";
import { recordInboundUpdate } from "@/server/system/updates";
import type { TelegramUpdate } from "@/server/telegram/types";
import { FakeAi } from "../fakes/ai";
import { FakeTelegram } from "../fakes/telegram";

/** A bot wired to fakes, with helpers to send messages and press buttons as a user. */
export class BotHarness {
  tg = new FakeTelegram();
  ai = new FakeAi();
  now = new Date("2026-12-01T09:00:00Z"); // a Tuesday
  private updateId = Math.floor(Math.random() * 1_000_000);
  deps: BotDeps;

  constructor(overrides: Partial<BotDeps> = {}) {
    this.deps = {
      tg: this.tg,
      ai: this.ai,
      now: () => this.now,
      appUrl: "http://localhost:3000",
      botUsername: "pocket_test_bot",
      aiDailyCallCap: 100,
      defaultCurrency: "ETB",
      defaultLanguage: "en",
      ...overrides,
    };
  }

  private async run(update: TelegramUpdate) {
    await recordInboundUpdate({
      updateId: update.update_id,
      telegramUserId: null,
      kind: "test",
      rawInput: null,
    });
    await processUpdate(update, this.deps);
  }

  async send(userId: number, text: string, firstName = "Owner") {
    await this.run({
      update_id: this.updateId++,
      message: {
        message_id: this.updateId,
        from: { id: userId, first_name: firstName },
        chat: { id: userId, type: "private" },
        date: 0,
        text,
      },
    });
  }

  async sendVoice(userId: number, fileId: string) {
    this.tg.files.set(fileId, { data: Buffer.from("OggS"), filePath: "voice/file.oga" });
    await this.run({
      update_id: this.updateId++,
      message: {
        message_id: this.updateId,
        from: { id: userId },
        chat: { id: userId, type: "private" },
        date: 0,
        voice: { file_id: fileId, file_unique_id: fileId, duration: 3, mime_type: "audio/ogg" },
      },
    });
  }

  async sendPhoto(userId: number, fileId: string) {
    this.tg.files.set(fileId, { data: Buffer.from([0xff, 0xd8]), filePath: "photos/file.jpg" });
    await this.run({
      update_id: this.updateId++,
      message: {
        message_id: this.updateId,
        from: { id: userId },
        chat: { id: userId, type: "private" },
        date: 0,
        photo: [
          { file_id: fileId, file_unique_id: fileId, width: 800, height: 600, file_size: 1000 },
        ],
      },
    });
  }

  async press(userId: number, data: string, messageId = this.tg.last().messageId) {
    await this.run({
      update_id: this.updateId++,
      callback_query: {
        id: `cb${this.updateId}`,
        from: { id: userId },
        message: { message_id: messageId, chat: { id: userId, type: "private" } },
        data,
      },
    });
  }

  /** Runs onboarding for a new owner and returns once the shop is ready. */
  async onboard(userId: number, shopName = "Abebe Hardware") {
    await this.send(userId, "/start");
    await this.send(userId, shopName);
    await this.press(userId, "ob:cur:ETB");
    await this.press(userId, "ob:lang:en");
  }
}
