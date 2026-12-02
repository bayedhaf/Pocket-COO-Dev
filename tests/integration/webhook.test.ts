import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import type { TelegramUpdate } from "@/server/telegram/types";
import { handleWebhook, type WebhookDeps } from "@/server/telegram/webhook";
import { resetDatabase } from "./db";

const SECRET = "test_webhook_secret_123";

function request(body: unknown, secret: string | null = SECRET): Request {
  return new Request("http://localhost/api/telegram/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(secret ? { "x-telegram-bot-api-secret-token": secret } : {}),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const textUpdate = (updateId: number, userId = 42): TelegramUpdate => ({
  update_id: updateId,
  message: {
    message_id: updateId,
    from: { id: userId, first_name: "A" },
    chat: { id: userId, type: "private" },
    date: 0,
    text: "Sold 3 bags of cement",
  },
});

describe("telegram webhook", () => {
  let processed: TelegramUpdate[];
  let rateLimitedChats: number[];
  let deps: WebhookDeps;

  beforeEach(async () => {
    await resetDatabase();
    processed = [];
    rateLimitedChats = [];
    deps = {
      secret: SECRET,
      rateLimitPerMinute: 3,
      now: () => new Date(),
      // Run queued work immediately so the test can observe it.
      schedule: (task) => void task(),
      process: async (update) => {
        processed.push(update);
      },
      notifyRateLimited: async (chatId) => {
        rateLimitedChats.push(chatId);
      },
    };
  });

  it("rejects a missing or wrong secret token", async () => {
    expect((await handleWebhook(request(textUpdate(1), null), deps)).status).toBe(401);
    expect((await handleWebhook(request(textUpdate(1), "wrong_secret_value_x"), deps)).status).toBe(
      401,
    );
    expect(processed).toHaveLength(0);
    expect(await prisma.messageLog.count()).toBe(0);
  });

  it("stores the update, queues it and answers 200", async () => {
    const response = await handleWebhook(request(textUpdate(10)), deps);
    expect(response.status).toBe(200);
    expect(processed.map((u) => u.update_id)).toEqual([10]);
    const log = await prisma.messageLog.findFirstOrThrow();
    expect(log).toMatchObject({ direction: "IN", kind: "text", rawInput: "Sold 3 bags of cement" });
  });

  it("ignores duplicate deliveries of the same update id", async () => {
    await handleWebhook(request(textUpdate(11)), deps);
    const again = await handleWebhook(request(textUpdate(11)), deps);
    expect(again.status).toBe(200);
    expect(processed).toHaveLength(1);
    expect(await prisma.messageLog.count()).toBe(1);
  });

  it("answers 200 to malformed payloads without processing them", async () => {
    expect((await handleWebhook(request("not json"), deps)).status).toBe(200);
    expect((await handleWebhook(request({ hello: "world" }), deps)).status).toBe(200);
    expect(processed).toHaveLength(0);
  });

  it("rate limits a sender and tells them once", async () => {
    for (let id = 100; id < 106; id += 1) await handleWebhook(request(textUpdate(id)), deps);
    expect(processed).toHaveLength(3);
    expect(rateLimitedChats).toEqual([42]);
    await handleWebhook(request(textUpdate(200, 43)), deps);
    expect(processed).toHaveLength(4);
  });
});
