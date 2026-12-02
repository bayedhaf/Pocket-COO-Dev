import { getBotDeps } from "@/server/bot/deps";
import { getEnv } from "@/server/env";
import { isAuthorizedCron } from "@/server/jobs/cron-auth";
import { runReminders } from "@/server/jobs/reminders";

export const maxDuration = 300;

/** Daily (Vercel Cron, see vercel.json): debt reminders. */
export async function GET(request: Request): Promise<Response> {
  if (!isAuthorizedCron(request, getEnv().CRON_SECRET)) {
    return new Response("unauthorized", { status: 401 });
  }
  const deps = getBotDeps();
  return Response.json(await runReminders(deps.tg, deps.now()));
}
