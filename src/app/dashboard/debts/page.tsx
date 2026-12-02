import { markDebtPaidAction } from "@/app/actions";
import { EmptyState, PageHeader } from "@/components/dashboard/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { formatDay } from "@/server/dates";
import { getShop, listOpenDebts } from "@/server/dashboard/queries";
import { formatMoney } from "@/server/money";

export const metadata = { title: "Debts · Pocket COO" };

export default async function DebtsPage() {
  const db = await requireShopDb();
  const [shop, debts] = await Promise.all([getShop(db), listOpenDebts(db, new Date())]);
  const currency = shopCurrency(shop);
  const money = (m: number) => formatMoney(m, currency);
  const total = debts.reduce((sum, d) => sum + d.balanceMinor, 0);

  return (
    <>
      <PageHeader
        title="Debts"
        description={debts.length ? `Total owed: ${money(total)}` : undefined}
      />
      {debts.length === 0 ? (
        <EmptyState title="Nobody owes you money">
          Credit sales with a due date appear here.
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-[20px] border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Due</TableHead>
                <TableHead className="text-right">Original</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="text-right">Reminders</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {debts.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.customer}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {d.dueDate ? formatDay(d.dueDate) : "—"}{" "}
                    {d.overdue && <Badge variant="destructive">Overdue</Badge>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(d.originalMinor)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{money(d.balanceMinor)}</TableCell>
                  <TableCell className="text-right tabular-nums">{d.remindersSent}</TableCell>
                  <TableCell className="text-right">
                    <form action={markDebtPaidAction}>
                      <input type="hidden" name="debtId" value={d.id} />
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        aria-label={`Mark ${d.customer}'s debt of ${money(d.balanceMinor)} as paid`}
                      >
                        Mark paid
                      </Button>
                    </form>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
