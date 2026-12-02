import type { Instrumentation } from "next";

/**
 * Runs once when the server starts. Validates environment variables so a bad
 * deployment fails loudly at boot instead of on the first Telegram message.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getEnv } = await import("@/server/env");
  getEnv();
}

/** Error monitoring hook: forwards uncaught server errors (path only, no query/body). */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { reportError } = await import("@/server/logger");
  await reportError("unhandled_request_error", err, {
    method: request.method,
    route: context.routePath,
    routeType: context.routeType,
  });
};
