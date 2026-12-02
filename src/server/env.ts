import { z } from "zod";
import { SUPPORTED_CURRENCIES } from "@/server/money";
import { SUPPORTED_LANGUAGES } from "@/server/i18n";

const intFromEnv = (fallback: number) => z.coerce.number().int().positive().default(fallback);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url(),
    GEMINI_API_KEY: z.string().min(1),
    GEMINI_MODEL: z.string().min(1),
    GEMINI_MODEL_FAST: z.string().min(1).optional(),
    TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[A-Za-z0-9_-]+$/, "must look like 123456:ABC-xyz"),
    TELEGRAM_BOT_USERNAME: z.string().min(1).optional(),
    TELEGRAM_WEBHOOK_SECRET: z
      .string()
      .regex(/^[A-Za-z0-9_-]{16,256}$/, "16-256 chars of A-Z, a-z, 0-9, _ or -"),
    APP_URL: z.url(),
    SESSION_SECRET: z.string().min(32),
    CRON_SECRET: z.string().min(16),
    DEFAULT_CURRENCY: z.enum(SUPPORTED_CURRENCIES).default("ETB"),
    DEFAULT_LANGUAGE: z.enum(SUPPORTED_LANGUAGES).default("en"),
    APP_TIMEZONE: z
      .string()
      .refine(
        (tz) => Intl.supportedValuesOf("timeZone").includes(tz) || tz === "UTC",
        "unknown IANA timezone",
      )
      .default("Africa/Addis_Ababa"),
    AI_DAILY_CALL_CAP: intFromEnv(300),
    AI_TIMEOUT_MS: intFromEnv(20_000),
    WEBHOOK_RATE_LIMIT_PER_MINUTE: intFromEnv(30),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
    ERROR_WEBHOOK_URL: z.url().optional(),
    // Privacy-friendly, cookie-free analytics (Plausible-compatible script). Off by default.
    ANALYTICS_ENABLED: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    ANALYTICS_DOMAIN: z.string().min(1).optional(),
    ANALYTICS_SCRIPT_URL: z.url().default("https://plausible.io/js/script.js"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;

    const url = new URL(env.APP_URL);
    const hostname = url.hostname
      .replace(/^\[|\]$/g, "")
      .toLowerCase()
      .replace(/\.$/, "");
    const isLoopback =
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname === "::1" ||
      /^127(?:\.\d{1,3}){3}$/.test(hostname);
    if (url.protocol !== "https:" || isLoopback) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message: "must use an HTTPS, non-local URL in production",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

/** Parses process.env once. Throws a readable error listing every bad variable. */
export function getEnv(): Env {
  if (cached) return cached;
  // Treat empty strings ("FOO=") as unset so optional variables can be left blank.
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${lines.join("\n")}`);
  }
  cached = result.data;
  return cached;
}

/** Test helper: forget the cached env so the next getEnv() re-reads process.env. */
export function resetEnvCache(): void {
  cached = undefined;
}
