import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * The raw, UNSCOPED Prisma client. Only the modules allowed by the ESLint
 * `no-restricted-imports` rule may import it: shop-owned data must go through
 * `scopedDb(shopId)` in ./scoped.ts.
 */
function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  // Small pool: serverless functions run many instances, each with its own pool,
  // and DATABASE_URL should point at the provider's pooler in production.
  const adapter = new PrismaPg({ connectionString, max: 5 });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
