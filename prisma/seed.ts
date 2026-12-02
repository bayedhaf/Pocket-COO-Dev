/**
 * Demo data for local development: one shop with customers, stock, sales, expenses
 * and an open debt. Run with `pnpm db:seed`. Safe to re-run (it replaces the demo shop).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" }),
});

const DEMO_CODE = "demoshop";
const day = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * day);

async function main() {
  await prisma.shop.deleteMany({ where: { publicCode: DEMO_CODE } });

  const shop = await prisma.shop.create({
    data: {
      name: "Demo Hardware",
      currency: "ETB",
      language: "en",
      onboardingStep: "DONE",
      publicCode: DEMO_CODE,
    },
  });
  const shopId = shop.id;

  await prisma.telegramUser.upsert({
    where: { telegramId: BigInt(1000001) },
    update: { shopId, role: "OWNER" },
    create: { shopId, telegramId: BigInt(1000001), chatId: BigInt(1000001), firstName: "Demo" },
  });

  const [abebe, sara] = await Promise.all([
    prisma.customer.create({ data: { shopId, name: "Abebe", nameKey: "abebe" } }),
    prisma.customer.create({ data: { shopId, name: "Sara", nameKey: "sara" } }),
  ]);

  const [cement, rebar] = await Promise.all([
    prisma.product.create({
      data: {
        shopId,
        name: "Cement bag",
        nameKey: "cement bag",
        unit: "bag",
        priceMinor: 150000,
        stockQty: 37,
        reorderLevel: 10,
      },
    }),
    prisma.product.create({
      data: {
        shopId,
        name: "Rebar 12mm",
        nameKey: "rebar 12mm",
        unit: "piece",
        priceMinor: 45000,
        stockQty: 6,
        reorderLevel: 20,
      },
    }),
    prisma.product.create({
      data: {
        shopId,
        name: "Paint 4L",
        nameKey: "paint 4l",
        unit: "tin",
        priceMinor: 120000,
        stockQty: 15,
        reorderLevel: 5,
      },
    }),
  ]);

  const sales = [
    { when: 6, product: cement, qty: 4, customer: sara.id },
    { when: 4, product: rebar, qty: 10, customer: null },
    { when: 2, product: cement, qty: 2, customer: null },
  ];
  for (const s of sales) {
    const total = s.qty * (s.product.priceMinor ?? 0);
    await prisma.transaction.create({
      data: {
        shopId,
        type: "SALE",
        amountMinor: total,
        customerId: s.customer,
        occurredAt: daysAgo(s.when),
        confirmedAt: daysAgo(s.when),
        lineItems: {
          create: [
            {
              shopId,
              productId: s.product.id,
              description: s.product.name,
              quantity: s.qty,
              unitPriceMinor: s.product.priceMinor,
              totalMinor: total,
            },
          ],
        },
      },
    });
  }

  await prisma.transaction.create({
    data: {
      shopId,
      type: "EXPENSE",
      amountMinor: 80000,
      description: "Transport",
      occurredAt: daysAgo(3),
      confirmedAt: daysAgo(3),
    },
  });

  const credit = await prisma.transaction.create({
    data: {
      shopId,
      type: "SALE",
      amountMinor: 450000,
      customerId: abebe.id,
      occurredAt: daysAgo(1),
      confirmedAt: daysAgo(1),
      lineItems: {
        create: [
          {
            shopId,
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
  await prisma.debt.create({
    data: {
      shopId,
      transactionId: credit.id,
      customerId: abebe.id,
      originalMinor: 450000,
      balanceMinor: 450000,
      dueDate: new Date(Date.now() + 2 * day),
    },
  });

  console.log(`Seeded demo shop ${shop.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
