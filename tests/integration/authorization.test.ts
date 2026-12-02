import { beforeEach, describe, expect, it } from "vitest";
import { listCustomers, listOpenDebts, listTransactions } from "@/server/dashboard/queries";
import { scopedDb } from "@/server/db/scoped";
import {
  cancelDraftGroup,
  confirmDraftGroup,
  loadDraftView,
  markDebtPaid,
} from "@/server/ledger/service";
import { createShop, resetDatabase } from "./db";

describe("shop isolation (shop A cannot access shop B)", () => {
  let shopA: string;
  let shopB: string;
  let bCustomerId: string;

  beforeEach(async () => {
    await resetDatabase();
    shopA = (await createShop("A")).id;
    shopB = (await createShop("B")).id;
    const b = scopedDb(shopB);
    const customer = await b.customer.create({
      data: { shopId: shopB, name: "Abebe", nameKey: "abebe" },
    });
    bCustomerId = customer.id;
    await b.transaction.create({
      data: { shopId: shopB, type: "SALE", amountMinor: 1000, confirmedAt: new Date() },
    });
  });

  it("cannot read B's rows by id or by listing", async () => {
    const a = scopedDb(shopA);
    expect(await a.customer.findUnique({ where: { id: bCustomerId } })).toBeNull();
    expect(await a.customer.findMany()).toEqual([]);
    expect(await a.transaction.count()).toBe(0);
    expect(await a.shop.findUnique({ where: { id: shopB } })).toMatchObject({ id: shopA });
  });

  it("cannot update or delete B's rows", async () => {
    const a = scopedDb(shopA);
    await expect(
      a.customer.update({ where: { id: bCustomerId }, data: { name: "Hacked" } }),
    ).rejects.toThrow();
    expect((await a.customer.updateMany({ data: { name: "Hacked" } })).count).toBe(0);
    expect((await a.transaction.deleteMany()).count).toBe(0);
    const stillThere = await scopedDb(shopB).customer.findUniqueOrThrow({
      where: { id: bCustomerId },
    });
    expect(stillThere.name).toBe("Abebe");
  });

  it("cannot create rows inside B even when asked to", async () => {
    const a = scopedDb(shopA);
    const created = await a.customer.create({
      data: { shopId: shopB, name: "Sneaky", nameKey: "sneaky" },
    });
    expect(created.shopId).toBe(shopA);
    expect(await scopedDb(shopB).customer.count()).toBe(1);
  });

  it("keeps the scope inside interactive transactions", async () => {
    const a = scopedDb(shopA);
    const count = await a.$transaction(async (tx) => tx.customer.count());
    expect(count).toBe(0);
  });
});

describe("ledger and dashboard functions refuse other shops' ids", () => {
  beforeEach(resetDatabase);

  it("cannot confirm, cancel, view, mark paid or export another shop's data", async () => {
    const a = scopedDb((await createShop("A")).id);
    const bShop = await createShop("B");
    const b = scopedDb(bShop.id);
    const now = new Date("2026-12-01T10:00:00Z");

    const customer = await b.customer.create({
      data: { shopId: bShop.id, name: "Abebe", nameKey: "abebe" },
    });
    const draft = await b.transaction.create({
      data: { shopId: bShop.id, type: "EXPENSE", amountMinor: 500, description: "secret" },
    });
    const sale = await b.transaction.create({
      data: {
        shopId: bShop.id,
        type: "SALE",
        amountMinor: 900,
        customerId: customer.id,
        confirmedAt: now,
        occurredAt: now,
      },
    });
    const debt = await b.debt.create({
      data: {
        shopId: bShop.id,
        transactionId: sale.id,
        customerId: customer.id,
        originalMinor: 900,
        balanceMinor: 900,
      },
    });

    expect(await confirmDraftGroup(a, draft.id, now)).toEqual({ status: "already_handled" });
    expect(await cancelDraftGroup(a, draft.id, now)).toBe(false);
    expect(await loadDraftView(a, draft.id)).toBeNull();
    expect(await markDebtPaid(a, debt.id, now)).toBe(false);
    expect(await listTransactions(a, { status: "all" })).toEqual([]);
    expect(await listOpenDebts(a, now)).toEqual([]);
    expect(await listCustomers(a)).toEqual([]);

    const untouched = await b.transaction.findUniqueOrThrow({ where: { id: draft.id } });
    expect(untouched).toMatchObject({ confirmedAt: null, cancelledAt: null });
    expect((await b.debt.findUniqueOrThrow({ where: { id: debt.id } })).balanceMinor).toBe(900);
  });
});
