import { z } from "zod";

/** Transactions page / CSV export filters, parsed from untrusted query params. */
const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const transactionFiltersSchema = z.object({
  type: z.enum(["SALE", "EXPENSE", "PAYMENT"]).optional().catch(undefined),
  status: z.enum(["confirmed", "draft", "all"]).default("confirmed").catch("confirmed"),
  from: dateKey,
  to: dateKey,
});

export type TransactionFilters = z.infer<typeof transactionFiltersSchema>;

export function parseTransactionFilters(
  params: Record<string, string | string[] | undefined>,
): TransactionFilters {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  return transactionFiltersSchema.parse({
    type: first(params.type),
    status: first(params.status),
    from: first(params.from),
    to: first(params.to),
  });
}

export function filtersToQuery(filters: TransactionFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return params.toString();
}
