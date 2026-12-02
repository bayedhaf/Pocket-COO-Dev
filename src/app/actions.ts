"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { endSession, requireShopDb, startSession } from "@/server/auth/session";
import { SUPPORTED_LANGUAGES } from "@/server/i18n";
import { markDebtPaid } from "@/server/ledger/service";
import { SUPPORTED_CURRENCIES, isCurrency, parseToMinor } from "@/server/money";
import { consumeLoginToken } from "@/server/system/login";
import { deleteShopData } from "@/server/system/shops";

/** Dashboard server actions. Each one validates input and acts only on the session's shop. */

export async function signInAction(formData: FormData): Promise<void> {
  const token = z.string().max(200).safeParse(formData.get("token"));
  const shopId = token.success ? await consumeLoginToken(token.data, new Date()) : null;
  if (!shopId) redirect("/login?error=link");
  await startSession(shopId);
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}

const idSchema = z.string().min(1).max(40);

export async function markDebtPaidAction(formData: FormData): Promise<void> {
  const db = await requireShopDb();
  const debtId = idSchema.parse(formData.get("debtId"));
  await markDebtPaid(db, debtId, new Date());
  revalidatePath("/dashboard", "layout");
}

export interface FormState {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
}

const productSchema = z.object({
  productId: idSchema,
  price: z.string().trim().max(20),
  reorderLevel: z.coerce.number().int().min(0).max(1_000_000),
});

export async function updateProductAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const db = await requireShopDb();
  const parsed = productSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Check the values and try again." };
  const shop = await db.shop.findUniqueOrThrow({ where: { id: db.shopId } });
  const currency = isCurrency(shop.currency) ? shop.currency : "ETB";
  const priceMinor = parsed.data.price === "" ? null : parseToMinor(parsed.data.price, currency);
  if (parsed.data.price !== "" && priceMinor === null) {
    return {
      ok: false,
      message: "Price must be a number like 1500 or 1500.50.",
      errors: { price: "Invalid price" },
    };
  }
  const updated = await db.product.updateMany({
    where: { id: parsed.data.productId },
    data: { priceMinor, reorderLevel: parsed.data.reorderLevel },
  });
  if (updated.count !== 1) return { ok: false, message: "Product not found." };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Saved." };
}

const settingsSchema = z.object({
  name: z.string().trim().min(1, "Enter a business name").max(80),
  currency: z.enum(SUPPORTED_CURRENCIES),
  language: z.enum(SUPPORTED_LANGUAGES),
  remindersEnabled: z.literal("on").optional(),
  reminderMaxSends: z.coerce.number().int().min(0, "0–10").max(10, "0–10"),
  reminderIntervalDays: z.coerce.number().int().min(1, "1–30").max(30, "1–30"),
  aiDailyCallCap: z.union([
    z.literal(""),
    z.coerce.number().int().min(1, "1–5000").max(5000, "1–5000"),
  ]),
});

export async function updateSettingsAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const db = await requireShopDb();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] = issue.message;
    return { ok: false, message: "Please fix the highlighted fields.", errors };
  }
  const s = parsed.data;
  await db.shop.update({
    where: { id: db.shopId },
    data: {
      name: s.name,
      currency: s.currency,
      language: s.language,
      remindersEnabled: s.remindersEnabled === "on",
      reminderMaxSends: s.reminderMaxSends,
      reminderIntervalDays: s.reminderIntervalDays,
      aiDailyCallCap: s.aiDailyCallCap === "" ? null : s.aiDailyCallCap,
    },
  });
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Settings saved." };
}

export async function deleteShopAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const db = await requireShopDb();
  const shop = await db.shop.findUniqueOrThrow({ where: { id: db.shopId } });
  const typed = String(formData.get("confirm") ?? "").trim();
  if (typed !== "DELETE") {
    return { ok: false, message: "Type DELETE to confirm.", errors: { confirm: "Type DELETE" } };
  }
  await deleteShopData(shop.id);
  await endSession();
  redirect("/login?deleted=1");
}
