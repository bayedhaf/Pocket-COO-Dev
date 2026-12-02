import { databaseIsHealthy } from "@/server/system/health";

/** Liveness + database check for uptime monitors. Exposes no configuration. */
export async function GET(): Promise<Response> {
  const database = await databaseIsHealthy();
  return Response.json(
    { status: database ? "ok" : "degraded", database, time: new Date().toISOString() },
    { status: database ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
