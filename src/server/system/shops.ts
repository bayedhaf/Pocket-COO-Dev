import { prisma } from "@/server/db/client";

/**
 * "Delete my data": removes the shop and everything that belongs to it (all tables
 * cascade from Shop), including raw messages its users sent before being linked.
 */
export async function deleteShopData(shopId: string): Promise<void> {
  const users = await prisma.telegramUser.findMany({
    where: { shopId },
    select: { telegramId: true, role: true },
  });
  const ownerIds = users.filter((u) => u.role === "OWNER").map((u) => u.telegramId);
  await prisma.$transaction([
    prisma.messageLog.deleteMany({ where: { telegramUserId: { in: ownerIds } } }),
    prisma.shop.delete({ where: { id: shopId } }),
  ]);
}

/** Owner chat ids for notifications (customer orders, reminders, reports). */
export async function ownerChatIds(shopId: string): Promise<bigint[]> {
  const owners = await prisma.telegramUser.findMany({
    where: { shopId, role: "OWNER" },
    select: { chatId: true },
  });
  return owners.map((o) => o.chatId);
}

/** Shops that finished onboarding (cron jobs fan out over these). */
export async function activeShops(options: { remindersOnly?: boolean } = {}) {
  return prisma.shop.findMany({
    where: { onboardingStep: "DONE", ...(options.remindersOnly ? { remindersEnabled: true } : {}) },
    orderBy: { createdAt: "asc" },
  });
}
