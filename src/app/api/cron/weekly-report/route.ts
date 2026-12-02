import { getBotDeps } from "@/server/bot/deps";
import { getEnv } from "@/server/env";
import { isAuthorizedCron } from "@/server/jobs/cron-auth";
import { runWeeklyReports } from "@/server/jobs/weekly-report";

export const maxDuration = 300;

/** Mondays (Vercel Cron, see vercel.json): weekly report to every owner. */
export async function GET(request: Request): Promise<Response> {
  if (!isAuthorizedCron(request, getEnv().CRON_SECRET)) {
    return new Response("unauthorized", { status: 401 });
  }
  const deps = getBotDeps();
  const result = await runWeeklyReports(deps.tg, deps.now());
  return Response.json({ sent: result.sent, skipped: result.skipped });
}
