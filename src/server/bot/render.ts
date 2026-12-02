import type { StockOp } from "@/server/bot/plan";
import { formatDay } from "@/server/dates";
import type { Messages } from "@/server/i18n";
import type { DraftView } from "@/server/ledger/service";
import { formatMoney, type Currency } from "@/server/money";

/** Pure text rendering for draft cards and confirmations. */

function lineText(line: DraftView["lines"][number], currency: Currency): string {
  const total = line.totalMinor > 0 ? ` = ${formatMoney(line.totalMinor, currency)}` : "";
  return `${line.quantity} × ${line.description}${total}`;
}

function typeLabel(view: DraftView, t: Messages): string {
  if (view.source === "CUSTOMER_ORDER") return t.labels.order;
  return view.type === "SALE"
    ? t.labels.sale
    : view.type === "EXPENSE"
      ? t.labels.expense
      : t.labels.payment;
}

/** Body lines describing an entry (shared by the draft card and the confirmation). */
export function describeEntry(view: DraftView, t: Messages, currency: Currency): string[] {
  const money = (minor: number) => formatMoney(minor, currency);
  const lines = [`${typeLabel(view, t)}:`];
  for (const line of view.lines) lines.push(`• ${lineText(line, currency)}`);
  if (view.description) lines.push(`${t.labels.note}: ${view.description}`);
  if (view.customerName) {
    if (view.type === "SALE" && view.dueDate) {
      const owes = view.amountMinor - view.paidNowMinor;
      lines.push(
        `${t.labels.customer}: ${view.customerName} ${t.labels.owes} ${money(owes)}, ${t.labels.due} ${formatDay(view.dueDate)}`,
      );
    } else {
      lines.push(`${t.labels.customer}: ${view.customerName}`);
    }
  }
  if (view.paidNowMinor > 0) lines.push(`${t.labels.paidNow}: ${money(view.paidNowMinor)}`);
  lines.push(`${t.labels.total}: ${money(view.amountMinor)}`);
  return lines;
}

export function renderDraftCard(view: DraftView, t: Messages, currency: Currency): string {
  return [t.draftHeader, "", ...describeEntry(view, t, currency), "", t.draftFooter].join("\n");
}

/** One-line summary, e.g. "3 × Cement bag, Abebe owes 4,500 Br, due Fri, Dec 4". */
export function summarizeEntry(view: DraftView, t: Messages, currency: Currency): string {
  const money = (minor: number) => formatMoney(minor, currency);
  const items = view.lines.map((l) => `${l.quantity} × ${l.description}`).join(", ");
  const head = items || view.description || typeLabel(view, t);
  if (view.type === "SALE" && view.customerName && view.dueDate) {
    const owes = view.amountMinor - view.paidNowMinor;
    return `${head}, ${view.customerName} ${t.labels.owes} ${money(owes)}, ${t.labels.due} ${formatDay(view.dueDate)}`;
  }
  if (view.type === "PAYMENT" && view.customerName) {
    return `${typeLabel(view, t)} ${money(view.amountMinor)} (${view.customerName})`;
  }
  return `${head} – ${money(view.amountMinor)}`;
}

export function renderStockCard(ops: StockOp[], t: Messages): string {
  const lines = ops.map((op) =>
    op.mode === "set"
      ? `• ${t.labels.stockSet}: ${op.name} → ${op.quantity}`
      : `• ${t.labels.stockAdd}: ${op.name} +${op.quantity}`,
  );
  return [t.draftHeader, "", ...lines, "", t.draftFooter].join("\n");
}
