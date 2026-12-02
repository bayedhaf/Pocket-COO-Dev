/**
 * E2E fixture data: shop A (with sales, a debt and low stock) and shop B (whose data
 * must never appear in A's session). Writes fresh one-time login tokens per shop.
 */
import { writeFileSync } from "node:fs";
import { createLoginLink } from "../src/server/auth/login-token";
import { scopedDb } from "../src/server/db/scoped";
import { prisma } from "../src/server/db/client";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.includes("test")) throw new Error("Refusing to seed a non-test database");
  await prisma.$executeRawUnsafe(
    `TRUNCATE "Waitlist","LoginToken","AiUsage","MessageLog","Reminder","Debt","LineItem","Transaction","Product","TelegramUser","Customer","Shop" CASCADE`,
  );

  const now = new Date();
  const day = 86_400_000;
  const makeShop = (name: string, publicCode: string) =>
    prisma.shop.create({ data: { name, publicCode, onboardingStep: "DONE", currency: "ETB" } });

  const shopA = await makeShop("Alpha Hardware", "alphae2e");
  const a = scopedDb(shopA.id);
  const abebe = await a.customer.create({
    data: { shopId: shopA.id, name: "Abebe", nameKey: "abebe" },
  });
  const cement = await a.product.create({
    data: {
      shopId: shopA.id,
      name: "Cement bag",
      nameKey: "cement bag",
      priceMinor: 150000,
      stockQty: 4,
      reorderLevel: 10,
    },
  });
  const sale = await a.transaction.create({
    data: {
      shopId: shopA.id,
      type: "SALE",
      amountMinor: 450000,
      customerId: abebe.id,
      occurredAt: now,
      confirmedAt: now,
      lineItems: {
        create: [
          {
            shopId: shopA.id,
            productId: cement.id,
            description: "Cement bag",
            quantity: 3,
            unitPriceMinor: 150000,
            totalMinor: 450000,
          },
        ],
      },
    },
  });
  await a.debt.create({
    data: {
      shopId: shopA.id,
      transactionId: sale.id,
      customerId: abebe.id,
      originalMinor: 450000,
      balanceMinor: 450000,
      dueDate: new Date(now.getTime() - 2 * day),
    },
  });
  await a.transaction.create({
    data: {
      shopId: shopA.id,
      type: "EXPENSE",
      amountMinor: 80000,
      description: "Transport",
      occurredAt: now,
      confirmedAt: now,
    },
  });

  const shopB = await makeShop("Bravo Bakery", "bravoe2e");
  const b = scopedDb(shopB.id);
  const secret = await b.customer.create({
    data: { shopId: shopB.id, name: "Bekele Secret", nameKey: "bekele secret" },
  });
  await b.transaction.create({
    data: {
      shopId: shopB.id,
      type: "SALE",
      amountMinor: 777700,
      customerId: secret.id,
      description: "Bravo only",
      occurredAt: now,
      confirmedAt: now,
    },
  });

  const tokens = async (shop: typeof a, n: number) => {
    const out: string[] = [];
    for (let i = 0; i < n; i += 1) {
      const link = await createLoginLink(shop, "http://localhost:3100", now);
      out.push(new URL(link).searchParams.get("token") ?? "");
    }
    return out;
  };
  writeFileSync(
    "e2e/.tokens.json",
    JSON.stringify({ a: await tokens(a, 30), b: await tokens(b, 5) }),
  );
  await prisma.$disconnect();
}

void main();
