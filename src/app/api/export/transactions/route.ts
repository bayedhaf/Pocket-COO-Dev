import { getSessionShopId } from "@/server/auth/session";
import { shopCurrency } from "@/server/bot/context";
import { transactionsCsv } from "@/server/dashboard/csv";
import { parseTransactionFilters } from "@/server/dashboard/filters";
import { getShop, listTransactions, toCsvRows } from "@/server/dashboard/queries";
import { scopedDb } from "@/server/db/scoped";

/** CSV export of the signed-in shop's transactions, using the page's filters. */
export async function GET(request: Request): Promise<Response> {
  const shopId = await getSessionShopId();
  if (!shopId) return new Response("unauthorized", { status: 401 });
  const db = scopedDb(shopId);
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const [shop, rows] = await Promise.all([
    getShop(db),
    listTransactions(db, parseTransactionFilters(params), 10_000),
  ]);
  return new Response(transactionsCsv(toCsvRows(rows), shopCurrency(shop)), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="transactions.csv"`,
      "cache-control": "no-store",
    },
  });
}
