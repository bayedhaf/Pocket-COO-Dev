import { prisma } from "@/server/db/client";

const TABLES = [
  "Waitlist",
  "LoginToken",
  "AiUsage",
  "MessageLog",
  "Reminder",
  "Debt",
  "LineItem",
  "Transaction",
  "Product",
  "TelegramUser",
  "Customer",
  "Shop",
];

/** Empties every table in the TEST database. Refuses to run against anything else. */
export async function resetDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL?.includes("test")) {
    throw new Error("Refusing to wipe a database whose URL does not contain 'test'");
  }
  await prisma.$executeRawUnsafe(
    `TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`,
  );
}

let counter = 0;

export async function createShop(name: string) {
  counter += 1;
  return prisma.shop.create({
    data: { name, publicCode: `t${Date.now().toString(36)}${counter}`, onboardingStep: "DONE" },
  });
}
