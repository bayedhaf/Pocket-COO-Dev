import { secretMatches } from "@/server/telegram/webhook";

/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". */
export function isAuthorizedCron(request: Request, cronSecret: string): boolean {
  const header = request.headers.get("authorization");
  return secretMatches(header, `Bearer ${cronSecret}`);
}
