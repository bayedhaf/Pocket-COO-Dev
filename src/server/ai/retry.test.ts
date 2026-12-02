import { describe, expect, it, vi } from "vitest";
import { AiUnavailableError } from "./errors";
import { isRetryable, withRetry } from "./retry";

const noSleep = () => Promise.resolve();

describe("withRetry", () => {
  it("retries rate limits and server errors, then succeeds", async () => {
    const task = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(Object.assign(new Error("busy"), { status: 429 }))
      .mockRejectedValueOnce(Object.assign(new Error("oops"), { status: 503 }))
      .mockResolvedValue("ok");
    await expect(withRetry(task, { attempts: 3, label: "t", sleep: noSleep })).resolves.toBe("ok");
    expect(task).toHaveBeenCalledTimes(3);
  });

  it("does not retry client errors and wraps the failure", async () => {
    const task = vi.fn().mockRejectedValue(Object.assign(new Error("bad"), { status: 400 }));
    await expect(
      withRetry(task, { attempts: 3, label: "t", sleep: noSleep }),
    ).rejects.toBeInstanceOf(AiUnavailableError);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("gives up after the attempt limit", async () => {
    const task = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("t/o"), { name: "TimeoutError" }));
    await expect(withRetry(task, { attempts: 2, label: "t", sleep: noSleep })).rejects.toThrow(
      /t failed/,
    );
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("classifies errors", () => {
    expect(isRetryable(Object.assign(new Error(), { statusCode: 500 }))).toBe(true);
    expect(isRetryable(Object.assign(new Error(), { status: 403 }))).toBe(false);
    expect(isRetryable(new TypeError("fetch failed"))).toBe(true);
    expect(isRetryable("weird")).toBe(false);
  });
});
