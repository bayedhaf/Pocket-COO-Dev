import { EmptyState, PageHeader } from "@/components/dashboard/parts";
import { Badge } from "@/components/ui/badge";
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
import { getShop, listCustomers } from "@/server/dashboard/queries";
import { formatMoney } from "@/server/money";

export const metadata = { title: "Customers · Pocket COO" };

export default async function CustomersPage() {
  const db = await requireShopDb();
  const [shop, customers] = await Promise.all([getShop(db), listCustomers(db)]);
  const money = (m: number) => formatMoney(m, shopCurrency(shop));

  return (
    <>
      <PageHeader
        title="Customers"
        description="Customers are added when you record a sale or payment with a name."
      />
      {customers.length === 0 ? (
        <EmptyState title="No customers yet">
          Try “Sold 2 bags of cement to Abebe” in Telegram.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-[20px] border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Sales</TableHead>
                <TableHead className="text-right">Total bought</TableHead>
                <TableHead className="text-right">Owes</TableHead>
                <TableHead>Last purchase</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    {c.name} {c.onTelegram && <Badge variant="secondary">Telegram</Badge>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{c.salesCount}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(c.salesMinor)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.owedMinor > 0 ? money(c.owedMinor) : "—"}
                  </TableCell>
                  <TableCell>{c.lastPurchase ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
