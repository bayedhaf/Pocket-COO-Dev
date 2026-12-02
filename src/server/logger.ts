/**
 * Structured JSON logging with privacy redaction.
 * Rule: logs never carry message text, names, phone numbers or amounts.
 * Only ids, counts, durations and event names are allowed through.
 */
type Level = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, string | number | boolean | null | undefined>;

const LEVEL_ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const BLOCKED_KEY =
  /text|name|phone|amount|total|balance|caption|transcript|message|username|note/i;
const PHONE_PATTERN = /\+?\d[\d\s-]{7,}\d/g;
// Query strings (login tokens, file paths) and long token-like strings in error messages.
const QUERY_PATTERN = /\?[^\s'"]+/g;
const TOKEN_PATTERN = /[A-Za-z0-9_-]{24,}/g;

/** Removes phone numbers, query strings and token-like strings from free text. */
export function scrubText(text: string): string {
  return text
    .replace(QUERY_PATTERN, "?[redacted]")
    .replace(TOKEN_PATTERN, "[redacted]")
    .replace(PHONE_PATTERN, "[redacted]");
}

export function redact(fields: LogFields): LogFields {
  const out: LogFields = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    if (BLOCKED_KEY.test(key)) {
      out[key] = "[redacted]";
    } else if (typeof value === "string") {
      out[key] = scrubText(value).slice(0, 200);
    } else {
      out[key] = value;
    }
  }
  return out;
}

function currentLevel(): Level {
  const raw = process.env.LOG_LEVEL;
  return raw === "debug" || raw === "warn" || raw === "error" ? raw : "info";
}

function write(level: Level, event: string, fields: LogFields = {}): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[currentLevel()]) return;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...redact(fields) });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (event: string, fields?: LogFields) => write("debug", event, fields),
  info: (event: string, fields?: LogFields) => write("info", event, fields),
  warn: (event: string, fields?: LogFields) => write("warn", event, fields),
  error: (event: string, fields?: LogFields) => write("error", event, fields),
};

/** Error-type name and a scrubbed message, safe to log. */
export function describeError(error: unknown): LogFields {
  if (error instanceof Error) {
    return {
      errorType: error.name,
      errorDetail: scrubText(error.message).slice(0, 300),
    };
  }
  return { errorType: typeof error };
}

/**
 * Error monitoring hook. Always logs; when ERROR_WEBHOOK_URL is set, also POSTs a
 * redacted JSON payload there (works with Sentry/Slack-style ingest endpoints or any
 * collector). Never throws.
 */
export async function reportError(event: string, error: unknown, fields: LogFields = {}) {
  const payload = { event, ...describeError(error), ...redact(fields) };
  write("error", event, payload);
  const url = process.env.ERROR_WEBHOOK_URL;
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ts: new Date().toISOString(), ...payload }),
      signal: AbortSignal.timeout(3_000),
    });
  } catch {
    write("warn", "error_webhook_failed");
  }
}
