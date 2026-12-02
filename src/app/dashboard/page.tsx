import { KpiCard } from "@/components/dashboard/kpi-card";
import { EmptyState, Panel } from "@/components/dashboard/parts";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { Progress } from "@/components/motion/primitives";
import { Reveal } from "@/components/motion/reveal";
import { requireShopDb } from "@/server/auth/session";
import { shopCurrency } from "@/server/bot/context";
import { formatDay } from "@/server/dates";
import { getDashboard, getShop } from "@/server/dashboard/queries";
import type { Delta } from "@/server/dashboard/series";
import { formatMoney } from "@/server/money";

export const metadata = { title: "Overview · Pocket COO" };

function deltaChip(
  d: Delta,
  higherIsGood: boolean,
): { text: string; tone: "good" | "bad" | "neutral" } {
  if (d.kind === "none") return { text: "No change", tone: "neutral" };
  if (d.kind === "new") return { text: "New today", tone: higherIsGood ? "good" : "neutral" };
  if (d.percent === 0) return { text: "Same as yesterday", tone: "neutral" };
  const up = d.percent > 0;
  return {
    text: `${up ? "▲" : "▼"} ${Math.abs(d.percent)}% vs yesterday`,
    tone: up === higherIsGood ? "good" : "bad",
  };
}

const TYPE_LABEL = { SALE: "Sale", EXPENSE: "Expense", PAYMENT: "Payment" } as const;

export default async function OverviewPage() {
  const db = await requireShopDb();
  const [shop, data] = await Promise.all([getShop(db), getDashboard(db, new Date())]);
  const currency = shopCurrency(shop);
  const money = (m: number) => formatMoney(m, currency);
  const { kpis } = data;
  const sales = deltaChip(kpis.sales.delta, true);
  const expenses = deltaChip(kpis.expenses.delta, false);
  const profit = deltaChip(kpis.profit.delta, true);
  const maxDebt = Math.max(1, ...data.debts.map((d) => d.balanceMinor));
  const hasSales = data.chart.some((d) => d.salesMinor > 0);
  const chartSummary = data.chart
    .map((d) => `${formatDay(d.date)}: ${money(d.salesMinor)}`)
    .join("; ");

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Overview</h1>
      <section aria-label="Today" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          index={0}
          label="Sales today"
          value={money(kpis.sales.value)}
          chip={sales.text}
          chipTone={sales.tone}
          spark={kpis.sales.spark}
          sparkLabel="Daily sales, last 7 days"
          tone="primary"
        />
        <KpiCard
          index={1}
          label="Expenses today"
          value={money(kpis.expenses.value)}
          chip={expenses.text}
          chipTone={expenses.tone}
          spark={kpis.expenses.spark}
          sparkLabel="Daily expenses, last 7 days"
          tone="warning"
        />
        <KpiCard
          index={2}
          label="Profit today"
          value={money(kpis.profit.value)}
          chip={profit.text}
          chipTone={profit.tone}
          spark={kpis.profit.spark}
          sparkLabel="Daily profit, last 7 days"
          tone="violet"
        />
        <KpiCard
          index={3}
          label="Owed to you"
          value={money(kpis.owed.value)}
          chip={kpis.owed.overdue > 0 ? `${kpis.owed.overdue} overdue` : "None overdue"}
          chipTone={kpis.owed.overdue > 0 ? "bad" : "good"}
          spark={kpis.owed.spark}
          sparkLabel="New credit given, last 7 days"
          tone="destructive"
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Sales, last 14 days" index={4} className="lg:col-span-2">
          {hasSales ? (
            <>
              <SalesChart
                points={data.chart.map((d, i) => ({
                  label: formatDay(d.date).replace(/,.*$/, "") + " " + Number(d.date.slice(8)),
                  sales: d.salesMinor,
                  salesText: money(d.salesMinor),
                  best: i === data.bestDay,
                }))}
              />
              <p className="sr-only">{chartSummary}</p>
              {data.bestDay >= 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Best day:{" "}
                  <span className="font-medium text-foreground">
                    {formatDay(data.chart[data.bestDay].date)}
                  </span>{" "}
                  · {money(data.chart[data.bestDay].salesMinor)}
                </p>
              )}
            </>
          ) : (
            <EmptyState title="No sales in the last 14 days">
              Send a sale to the bot, e.g. “Sold 2 bags of cement for 3,000”, and confirm it.
            </EmptyState>
          )}
        </Panel>

        <Panel title="Who owes you" index={5}>
          {data.debts.length === 0 ? (
            <EmptyState title="Nobody owes you money">
              Credit sales with a due date appear here.
            </EmptyState>
          ) : (
            <ul className="space-y-4">
              {data.debts.map((d, i) => {
                const status = d.overdue
                  ? `Late since ${formatDay(d.dueDate ?? "")}`
                  : d.dueDate
                    ? `Due ${formatDay(d.dueDate)}`
                    : "No due date";
                return (
                  <li key={d.customerName} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{d.customerName}</span>
                      <span className="tabular-nums">{money(d.balanceMinor)}</span>
                    </div>
                    <Progress
                      value={d.balanceMinor / maxDebt}
                      tone={d.overdue ? "destructive" : "warning"}
                      label={`${d.customerName} owes ${money(d.balanceMinor)}, ${status}`}
                      delayMs={i * 80}
                    />
                    <p
                      className={`text-xs ${d.overdue ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {status}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Recent activity" index={6} className="lg:col-span-2">
          {data.activity.length === 0 ? (
            <EmptyState title="No activity yet">
              Entries you send to the bot show up here.
            </EmptyState>
          ) : (
            <ul className="-mx-2 divide-y divide-border">
              {data.activity.map((row, i) => (
                <Reveal
                  as="li"
                  key={row.id}
                  index={i}
                  step={70}
                  className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors duration-200 hover:bg-card-hover"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      {TYPE_LABEL[row.type]}
                      {row.customer && (
                        <span className="text-muted-foreground">· {row.customer}</span>
                      )}
                      {row.draft && (
                        <span className="animate-glow rounded-full bg-warning/15 px-2 py-0.5 text-xs font-medium text-warning">
                          Draft
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatDay(row.date)}
                      {row.summary ? ` · ${row.summary}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums">{money(row.amountMinor)}</span>
                </Reveal>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Low stock" index={7}>
          {data.lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing is below its reorder level.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.lowStock.map((p) => (
                <li key={p.name} className="flex justify-between gap-2">
                  <span>{p.name}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {p.stockQty} left · reorder at {p.reorderLevel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
