import type { Shop, TelegramUser } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { publicCode } from "@/server/text";

/**
 * Cross-shop identity lookups. These run before we know which shop a Telegram update
 * belongs to, so they use the unscoped client and return exactly one shop.
 */
export interface Sender {
  user: TelegramUser;
  shop: Shop;
}

export async function findSender(telegramId: number): Promise<Sender | null> {
  const user = await prisma.telegramUser.findUnique({
    where: { telegramId: BigInt(telegramId) },
    include: { shop: true },
  });
  if (!user) return null;
  const { shop, ...rest } = user;
  return { user: rest, shop };
}

/** First contact from a new owner: creates their shop (onboarding starts at NAME). */
export async function createOwnerShop(
  telegramId: number,
  chatId: number,
  firstName: string | undefined,
  defaults: { currency: string; language: string },
): Promise<Sender> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const shop = await prisma.shop.create({
        data: {
          currency: defaults.currency,
          language: defaults.language,
          publicCode: publicCode(),
          telegramUsers: {
            create: {
              telegramId: BigInt(telegramId),
              chatId: BigInt(chatId),
              firstName: firstName?.slice(0, 64),
              role: "OWNER",
            },
          },
        },
        include: { telegramUsers: true },
      });
      const { telegramUsers, ...shopRow } = shop;
      return { shop: shopRow, user: telegramUsers[0] };
    } catch (error) {
      // Retry only on a publicCode collision; a duplicate telegramId means a parallel
      // update already created the shop, so return that one.
      const existing = await findSender(telegramId);
      if (existing) return existing;
      if (attempt === 2) throw error;
    }
  }
  throw new Error("unreachable");
}

/**
 * Customer opened t.me/<bot>?start=shop_<code>. Links them to that shop as a customer.
 * An existing owner is never converted into a customer.
 */
export async function joinShopAsCustomer(
  code: string,
  telegramId: number,
  chatId: number,
  firstName: string | undefined,
): Promise<Sender | null> {
  const shop = await prisma.shop.findUnique({ where: { publicCode: code } });
  if (!shop || shop.onboardingStep !== "DONE") return null;
  const existing = await findSender(telegramId);
  if (existing?.user.role === "OWNER") return existing;
  const user = await prisma.telegramUser.upsert({
    where: { telegramId: BigInt(telegramId) },
    create: {
      shopId: shop.id,
      telegramId: BigInt(telegramId),
      chatId: BigInt(chatId),
      firstName: firstName?.slice(0, 64),
      role: "CUSTOMER",
    },
    update: { shopId: shop.id, chatId: BigInt(chatId), customerId: null, state: {} },
  });
  return { user, shop };
}
