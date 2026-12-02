import { prisma } from "@/server/db/client";

/** True when the database answers a trivial query within the timeout. */
export async function databaseIsHealthy(timeoutMs = 3_000): Promise<boolean> {
  const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), timeoutMs));
  const check = prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false);
  return Promise.race([check, timeout]);
}
