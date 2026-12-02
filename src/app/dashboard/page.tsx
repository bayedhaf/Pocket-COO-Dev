import { EmptyState, PageHeader, StatCard } from "@/components/dashboard/parts";
import { WeeklyChart } from "@/components/dashboard/weekly-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { niceMax } from "@/lib/chart";
import { shopCurrency } from "@/server/bot/context";
import { requireShopDb } from "@/server/auth/session";
import { formatDay } from "@/server/dates";
import { getOverview, getShop } from "@/server/dashboard/queries";
import { formatMoney } from "@/server/money";

export const metadata = { title: "Overview · Pocket COO" };

export default async function OverviewPage() {
  const db = await requireShopDb();
  const [shop, overview] = await Promise.all([getShop(db), getOverview(db, new Date())]);
  const currency = shopCurrency(shop);
  const money = (m: number) => formatMoney(m, currency);
  const max = niceMax(
    Math.max(0, ...overview.weeks.map((w) => Math.max(w.salesMinor, w.expensesMinor))),
  );
  const hasData = overview.weeks.some((w) => w.salesMinor > 0 || w.expensesMinor > 0);

  return (
    <>
      <PageHeader
        title="Overview"
        description={`This week since ${formatDay(overview.weekStart)}`}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Sales this week"
          value={money(overview.week.salesMinor)}
          hint={`${overview.week.saleCount} sales`}
        />
        <StatCard label="Expenses this week" value={money(overview.week.expensesMinor)} />
        <StatCard label="Profit this week" value={money(overview.week.profitMinor)} />
        <StatCard
          label="Owed to you"
          value={money(overview.owedMinor)}
          hint={`${overview.debtorCount} ${overview.debtorCount === 1 ? "customer" : "customers"} · ${overview.overdueCount} overdue`}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              <h2>Sales and expenses, last 8 weeks</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {hasData ? (
              <WeeklyChart
                max={max}
                tickLabels={[money(0), money(Math.round(max / 2)), money(max)]}
                points={overview.weeks.map((w) => ({
                  label: formatDay(w.weekStart).replace(/^\w+, /, ""),
                  sales: w.salesMinor,
                  expenses: w.expensesMinor,
                  salesText: money(w.salesMinor),
                  expensesText: money(w.expensesMinor),
                }))}
              />
            ) : (
              <EmptyState title="No confirmed entries yet">
                Send your first sale to the bot, e.g. “Sold 2 bags of cement for 3,000”.
              </EmptyState>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Low stock</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {overview.lowStock.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing is below its reorder level.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {overview.lowStock.map((p) => (
                  <li key={p.name} className="flex justify-between gap-2">
                    <span>{p.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {p.stockQty} left · reorder at {p.reorderLevel}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
