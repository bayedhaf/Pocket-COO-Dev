import { prisma } from "./client";
import { scopeArgs } from "./scope-args";

/**
 * Returns a Prisma client that can only read and write rows belonging to `shopId`.
 * Every top-level query gets `shopId` added to its filter and stamped on created rows.
 * Never use $queryRaw/$executeRaw on this client: raw SQL bypasses the scope.
 *
 * Nested relation writes are not rewritten, so code must only connect ids that were
 * themselves loaded through the same scoped client.
 */
export function scopedDb(shopId: string) {
  if (!shopId) throw new Error("scopedDb requires a shopId");
  const client = prisma.$extends({
    name: "shop-scope",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const scopeField = model === "Shop" ? "id" : "shopId";
          return query(scopeArgs(operation, args, shopId, scopeField) as typeof args);
        },
      },
    },
  });
  return Object.assign(client, { shopId });
}

export type ScopedDb = ReturnType<typeof scopedDb>;
