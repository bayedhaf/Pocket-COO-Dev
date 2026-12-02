import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/dashboard/parts";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireShopDb } from "@/server/auth/session";
import { shopCurrency } from "@/server/bot/context";
import { filtersToQuery, parseTransactionFilters } from "@/server/dashboard/filters";
import { getShop, listTransactions } from "@/server/dashboard/queries";
import { formatMoney } from "@/server/money";

export const metadata = { title: "Transactions · Pocket COO" };

const selectClass =
  "h-8 rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export default async function TransactionsPage({
  searchParams,
}: PageProps<"/dashboard/transactions">) {
  const filters = parseTransactionFilters(await searchParams);
  const db = await requireShopDb();
  const [shop, rows] = await Promise.all([getShop(db), listTransactions(db, filters)]);
  const currency = shopCurrency(shop);
  const query = filtersToQuery(filters);

  return (
    <>
      <PageHeader
        title="Transactions"
        description="Sales, expenses and payments. Drafts only count after Confirm."
        actions={
          <a
            className={buttonVariants({ variant: "outline" })}
            href={`/api/export/transactions${query ? `?${query}` : ""}`}
          >
            Export CSV
          </a>
        }
      />
      <form className="mb-4 flex flex-wrap items-end gap-3" aria-label="Filter transactions">
        <div className="grid gap-1">
          <Label htmlFor="type">Type</Label>
          <select id="type" name="type" defaultValue={filters.type ?? ""} className={selectClass}>
            <option value="">All types</option>
            <option value="SALE">Sales</option>
            <option value="EXPENSE">Expenses</option>
            <option value="PAYMENT">Payments</option>
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="status">Status</Label>
          <select id="status" name="status" defaultValue={filters.status} className={selectClass}>
            <option value="confirmed">Confirmed</option>
            <option value="draft">Drafts</option>
            <option value="all">All</option>
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="date" defaultValue={filters.from} className="w-40" />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="to">To</Label>
          <Input id="to" name="to" type="date" defaultValue={filters.to} className="w-40" />
        </div>
        <button type="submit" className={buttonVariants()}>
          Apply
        </button>
        {query !== "status=confirmed" && query !== "" && (
          <Link href="/dashboard/transactions" className={buttonVariants({ variant: "ghost" })}>
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No transactions match">
          Try other filters, or record a sale in Telegram.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-[20px] border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Details</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                  <TableCell>
                    <span className="mr-2">{r.type.charAt(0) + r.type.slice(1).toLowerCase()}</span>
                    {r.status === "draft" && <Badge variant="outline">Draft</Badge>}
                  </TableCell>
                  <TableCell>{r.customer || "—"}</TableCell>
                  <TableCell className="max-w-xs truncate">
                    {r.items || r.description || "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(r.amountMinor, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {rows.length === 200 && (
        <p className="mt-2 text-sm text-muted-foreground">
          Showing the latest 200. Export CSV for more.
        </p>
      )}
    </>
  );
}
