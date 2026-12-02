import { logger } from "@/server/logger";
import { AiUnavailableError } from "./errors";

/** HTTP status from an SDK error, if it carries one (`status` or `statusCode`). */
export function errorStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null) return null;
  for (const key of ["status", "statusCode"] as const) {
    const value = (error as Record<string, unknown>)[key];
    if (typeof value === "number") return value;
  }
  return null;
}

const TRANSIENT_NAMES = new Set([
  "AbortError",
  "TimeoutError",
  "RequestTimeoutError",
  "ConnectionError",
  "APIConnectionError",
  "APIConnectionTimeoutError",
  "FetchError",
]);

/** Rate limits, server errors, timeouts, network failures and bad model output retry. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof AiUnavailableError) return true;
  const status = errorStatus(error);
  if (status !== null) return status === 408 || status === 429 || status >= 500;
  return error instanceof Error && (TRANSIENT_NAMES.has(error.name) || error instanceof TypeError);
}

export interface RetryOptions {
  attempts: number;
  label: string;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs `task` up to `attempts` times with exponential backoff and jitter.
 * Every final failure is an AiUnavailableError so callers can show one friendly message.
 */
export async function withRetry<T>(task: () => Promise<T>, options: RetryOptions): Promise<T> {
  const sleep = options.sleep ?? defaultSleep;
  const base = options.baseDelayMs ?? 500;
  let lastError: unknown;
  for (let attempt = 1; attempt <= options.attempts; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      lastError = error;
      const retry = attempt < options.attempts && isRetryable(error);
      logger.warn("ai_attempt_failed", {
        op: options.label,
        attempt,
        status: errorStatus(error) ?? undefined,
        errorType: error instanceof Error ? error.name : typeof error,
        willRetry: retry,
      });
      if (!retry) break;
      const delay = base * 2 ** (attempt - 1) + Math.floor(Math.random() * base);
      await sleep(delay);
    }
  }
  if (lastError instanceof AiUnavailableError) throw lastError;
  throw new AiUnavailableError(`${options.label} failed`, lastError);
}
