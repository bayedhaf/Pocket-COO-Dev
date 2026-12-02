import type { EntrySource } from "@/generated/prisma/client";
import type { CatalogProduct, EntryPlan, StockOp } from "@/server/bot/plan";
import { dateFromKey, keyFromDate } from "@/server/dates";
import type { ScopedDb } from "@/server/db/scoped";
import { displayName, nameKey } from "@/server/text";
import { allocatePayment, applyStockUpdate, checkStock, debtFromSale, stockDeltas } from "./ledger";

/**
 * Database side of the ledger. Every function takes a shop-scoped client, so it can
 * only ever see the current shop's rows. Maths is delegated to ./ledger.ts.
 */

export async function loadCatalog(db: ScopedDb): Promise<CatalogProduct[]> {
  return db.product.findMany({
    select: { id: true, name: true, nameKey: true, unit: true, priceMinor: true, stockQty: true },
    orderBy: { name: "asc" },
  });
}

export async function knownCustomerNames(db: ScopedDb, limit = 50): Promise<string[]> {
  const rows = await db.customer.findMany({
    select: { name: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((r) => r.name);
}

export async function findCustomerByName(db: ScopedDb, name: string) {
  return db.customer.findUnique({
    where: { shopId_nameKey: { shopId: db.shopId, nameKey: nameKey(name) } },
  });
}

export async function findOrCreateCustomer(db: ScopedDb, name: string) {
  const key = nameKey(name);
  return db.customer.upsert({
    where: { shopId_nameKey: { shopId: db.shopId, nameKey: key } },
    create: { shopId: db.shopId, name: displayName(name), nameKey: key },
    update: {},
  });
}

export interface OpenDebtRow {
  id: string;
  balanceMinor: number;
  createdAt: Date;
  dueDate: Date | null;
}

export async function openDebtsFor(db: ScopedDb, customerId: string): Promise<OpenDebtRow[]> {
  return db.debt.findMany({
    where: { customerId, status: "OPEN" },
    select: { id: true, balanceMinor: true, createdAt: true, dueDate: true },
    orderBy: { createdAt: "asc" },
  });
}

export interface DraftOptions {
  source: EntrySource;
  occurredAt: Date;
  orderedByChatId?: bigint;
}

/**
 * Saves an unconfirmed entry. A credit sale with a part payment becomes two drafts
 * (SALE + PAYMENT) that share one draft card and are confirmed together.
 * Returns the id the buttons refer to, plus all ids in the group.
 */
export async function createEntryDraft(
  db: ScopedDb,
  plan: EntryPlan,
  options: DraftOptions,
): Promise<{ mainId: string; ids: string[] }> {
  const customer = plan.customerName ? await findOrCreateCustomer(db, plan.customerName) : null;
  const shopId = db.shopId;
  const main = await db.transaction.create({
    data: {
      shopId,
      type: plan.type,
      amountMinor: plan.amountMinor,
      customerId: customer?.id ?? null,
      description: plan.description,
      source: options.source,
      occurredAt: options.occurredAt,
      dueDate: plan.dueDate ? dateFromKey(plan.dueDate) : null,
      orderedByChatId: options.orderedByChatId ?? null,
      lineItems: {
        create: plan.lines.map((line) => ({
          shopId,
          productId: line.productId,
          description: line.description,
          quantity: line.quantity,
          unitPriceMinor: line.unitPriceMinor,
          totalMinor: line.totalMinor,
        })),
      },
    },
  });
  const ids = [main.id];
  if (plan.type === "SALE" && plan.onCredit && plan.paidNowMinor > 0) {
    const payment = await db.transaction.create({
      data: {
        shopId,
        type: "PAYMENT",
        amountMinor: plan.paidNowMinor,
        customerId: customer?.id ?? null,
        source: options.source,
        occurredAt: options.occurredAt,
      },
    });
    ids.push(payment.id);
  }
  return { mainId: main.id, ids };
}

/** Remembers which Telegram message shows the draft, linking a SALE + PAYMENT group. */
export async function attachDraftCard(
  db: ScopedDb,
  ids: string[],
  chatId: bigint,
  messageId: number,
): Promise<void> {
  await db.transaction.updateMany({
    where: { id: { in: ids }, confirmedAt: null },
    data: { draftChatId: chatId, draftMessageId: messageId },
  });
}

export interface DraftView {
  id: string;
  type: "SALE" | "EXPENSE" | "PAYMENT";
  amountMinor: number;
  customerName: string | null;
  description: string | null;
  dueDate: string | null;
  paidNowMinor: number;
  lines: Array<{ description: string; quantity: number; totalMinor: number }>;
  source: EntrySource;
  orderedByChatId: bigint | null;
  status: "draft" | "confirmed" | "cancelled";
}

async function draftGroup(db: ScopedDb, mainId: string, groupIds: string[] = []) {
  const main = await db.transaction.findUnique({
    where: { id: mainId },
    include: { lineItems: true, customer: { select: { name: true } } },
  });
  if (!main) return null;
  // Siblings share the draft card; before the card exists the caller passes their ids.
  const linked =
    main.draftChatId !== null && main.draftMessageId !== null
      ? [{ draftChatId: main.draftChatId, draftMessageId: main.draftMessageId }]
      : [];
  const extra = groupIds.filter((id) => id !== main.id);
  const siblings =
    linked.length + extra.length > 0
      ? await db.transaction.findMany({
          where: {
            id: { not: main.id },
            cancelledAt: null,
            OR: [...linked, ...(extra.length > 0 ? [{ id: { in: extra } }] : [])],
          },
          include: { lineItems: true },
        })
      : [];
  return { main, siblings };
}

export async function loadDraftView(
  db: ScopedDb,
  mainId: string,
  groupIds: string[] = [],
): Promise<DraftView | null> {
  const group = await draftGroup(db, mainId, groupIds);
  if (!group) return null;
  const { main, siblings } = group;
  return {
    id: main.id,
    type: main.type,
    amountMinor: main.amountMinor,
    customerName: main.customer?.name ?? null,
    description: main.description,
    dueDate: main.dueDate ? keyFromDate(main.dueDate) : null,
    paidNowMinor: siblings
      .filter((s) => s.type === "PAYMENT")
      .reduce((sum, s) => sum + s.amountMinor, 0),
    lines: main.lineItems.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      totalMinor: l.totalMinor,
    })),
    source: main.source,
    orderedByChatId: main.orderedByChatId,
    status: main.confirmedAt ? "confirmed" : main.cancelledAt ? "cancelled" : "draft",
  };
}

export type ConfirmResult =
  | { status: "confirmed"; view: DraftView }
  | { status: "already_handled" }
  | { status: "insufficient_stock"; productName: string; available: number }
  | { status: "payment_rejected"; reason: "no_debt" | "too_large"; totalOwedMinor: number };

class AbortConfirm extends Error {
  constructor(readonly result: ConfirmResult) {
    super(result.status);
  }
}

/**
 * Confirms a draft group atomically: claims it (so double taps are harmless), applies
 * stock changes, creates the debt for credit sales and applies standalone payments.
 */
export async function confirmDraftGroup(
  db: ScopedDb,
  mainId: string,
  now: Date,
): Promise<ConfirmResult> {
  const group = await draftGroup(db, mainId);
  if (!group || group.main.confirmedAt || group.main.cancelledAt)
    return { status: "already_handled" };
  const entries = [group.main, ...group.siblings.filter((s) => !s.confirmedAt)];

  try {
    await db.$transaction(async (tx) => {
      const claimed = await tx.transaction.updateMany({
        where: { id: { in: entries.map((e) => e.id) }, confirmedAt: null, cancelledAt: null },
        data: { confirmedAt: now },
      });
      if (claimed.count !== entries.length) throw new AbortConfirm({ status: "already_handled" });

      const sale = entries.find((e) => e.type === "SALE");
      for (const entry of entries) {
        if (entry.type === "PAYMENT") continue;
        const deltas = stockDeltas({
          type: entry.type,
          amountMinor: entry.amountMinor,
          lines: entry.lineItems,
        });
        if (deltas.size === 0) continue;
        const products = await tx.product.findMany({
          where: { id: { in: [...deltas.keys()] } },
          select: { id: true, name: true, stockQty: true },
        });
        const check = checkStock(new Map(products.map((p) => [p.id, p.stockQty])), deltas);
        if (!check.ok) {
          const name = products.find((p) => p.id === check.productId)?.name ?? "";
          throw new AbortConfirm({
            status: "insufficient_stock",
            productName: name,
            available: check.available,
          });
        }
        for (const [productId, delta] of deltas) {
          await tx.product.update({
            where: { id: productId },
            data: { stockQty: { increment: delta } },
          });
        }
      }

      if (sale?.dueDate && sale.customerId) {
        // Credit sale: payments in the same group were made at the time of sale.
        const paidNow = entries
          .filter((e) => e.type === "PAYMENT")
          .reduce((sum, e) => sum + e.amountMinor, 0);
        const balance = debtFromSale(sale.amountMinor, paidNow);
        if (balance > 0) {
          await tx.debt.create({
            data: {
              shopId: db.shopId,
              transactionId: sale.id,
              customerId: sale.customerId,
              originalMinor: sale.amountMinor,
              balanceMinor: balance,
              dueDate: sale.dueDate,
            },
          });
        }
        return;
      }

      for (const payment of entries.filter((e) => e.type === "PAYMENT")) {
        if (!payment.customerId)
          throw new AbortConfirm({
            status: "payment_rejected",
            reason: "no_debt",
            totalOwedMinor: 0,
          });
        const debts = await tx.debt.findMany({
          where: { customerId: payment.customerId, status: "OPEN" },
          select: { id: true, balanceMinor: true, createdAt: true },
        });
        const allocation = allocatePayment(payment.amountMinor, debts);
        if (!allocation.ok) {
          throw new AbortConfirm({
            status: "payment_rejected",
            reason: allocation.reason,
            totalOwedMinor: allocation.totalOwedMinor,
          });
        }
        for (const a of allocation.allocations) {
          await tx.debt.update({
            where: { id: a.debtId },
            data: {
              balanceMinor: a.newBalanceMinor,
              ...(a.newBalanceMinor === 0 ? { status: "PAID", paidAt: now } : {}),
            },
          });
        }
      }
    });
  } catch (error) {
    if (error instanceof AbortConfirm) return error.result;
    throw error;
  }

  const view = await loadDraftView(db, mainId);
  if (!view) return { status: "already_handled" };
  return { status: "confirmed", view };
}

/** Cancels every unconfirmed draft in the group. Returns false if nothing was pending. */
export async function cancelDraftGroup(db: ScopedDb, mainId: string, now: Date): Promise<boolean> {
  const group = await draftGroup(db, mainId);
  if (!group) return false;
  const ids = [group.main.id, ...group.siblings.map((s) => s.id)];
  const result = await db.transaction.updateMany({
    where: { id: { in: ids }, confirmedAt: null, cancelledAt: null },
    data: { cancelledAt: now },
  });
  return result.count > 0;
}

/** Applies confirmed manual stock updates, creating products that don't exist yet. */
export async function applyStockOps(db: ScopedDb, ops: StockOp[]): Promise<void> {
  await db.$transaction(async (tx) => {
    for (const op of ops) {
      const existing = op.productId
        ? await tx.product.findUnique({ where: { id: op.productId } })
        : await tx.product.findUnique({
            where: { shopId_nameKey: { shopId: db.shopId, nameKey: nameKey(op.name) } },
          });
      if (existing) {
        await tx.product.update({
          where: { id: existing.id },
          data: { stockQty: applyStockUpdate(existing.stockQty, op.mode, op.quantity) },
        });
      } else {
        await tx.product.create({
          data: {
            shopId: db.shopId,
            name: displayName(op.name),
            nameKey: nameKey(op.name),
            stockQty: op.quantity,
          },
        });
      }
    }
  });
}

/** Marks a debt as paid in full by recording a confirmed PAYMENT (dashboard action). */
export async function markDebtPaid(db: ScopedDb, debtId: string, now: Date): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const debt = await tx.debt.findUnique({ where: { id: debtId } });
    if (!debt || debt.status !== "OPEN") return false;
    await tx.transaction.create({
      data: {
        shopId: db.shopId,
        type: "PAYMENT",
        amountMinor: debt.balanceMinor,
        customerId: debt.customerId,
        source: "DASHBOARD",
        occurredAt: now,
        confirmedAt: now,
      },
    });
    await tx.debt.update({
      where: { id: debt.id },
      data: { balanceMinor: 0, status: "PAID", paidAt: now },
    });
    return true;
  });
}
