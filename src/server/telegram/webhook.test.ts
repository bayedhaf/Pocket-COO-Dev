import { describe, expect, it } from "vitest";
import { describeInbound, secretMatches } from "./webhook";

describe("webhook helpers", () => {
  it("compares the secret header exactly", () => {
    expect(secretMatches("abc_123", "abc_123")).toBe(true);
    expect(secretMatches("abc_124", "abc_123")).toBe(false);
    expect(secretMatches("abc", "abc_123")).toBe(false);
    expect(secretMatches(null, "abc_123")).toBe(false);
  });

  it("classifies updates for the message log", () => {
    const chat = { id: 5, type: "private" };
    expect(
      describeInbound({
        update_id: 1,
        message: { message_id: 1, chat, date: 0, from: { id: 9 }, text: "/help" },
      }),
    ).toEqual({ kind: "command", telegramUserId: 9, chatId: 5, rawInput: "/help" });
    expect(
      describeInbound({
        update_id: 2,
        message: {
          message_id: 1,
          chat,
          date: 0,
          from: { id: 9 },
          voice: { file_id: "F", file_unique_id: "U", duration: 3 },
        },
      }),
    ).toMatchObject({ kind: "voice", rawInput: "[voice] F" });
    expect(
      describeInbound({
        update_id: 3,
        callback_query: { id: "q", from: { id: 9 }, data: "d:c:x" },
      }),
    ).toEqual({ kind: "callback", telegramUserId: 9, chatId: null, rawInput: "d:c:x" });
  });
});
