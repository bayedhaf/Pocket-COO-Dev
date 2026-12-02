import { LANGUAGE_NAMES, SUPPORTED_LANGUAGES, isLanguage, messages } from "@/server/i18n";
import { CURRENCIES, SUPPORTED_CURRENCIES, isCurrency } from "@/server/money";
import type { TelegramMessage } from "@/server/telegram/types";
import { reply, type BotContext } from "./context";
import { choiceKeyboard } from "./keyboards";

/** First-contact setup: business name, then currency, then language. */

function currencyKeyboard() {
  return choiceKeyboard(
    "ob:cur",
    SUPPORTED_CURRENCIES.map((code) => [code, `${code} (${CURRENCIES[code].symbol})`]),
  );
}

function languageKeyboard() {
  return choiceKeyboard(
    "ob:lang",
    SUPPORTED_LANGUAGES.map((code) => [code, LANGUAGE_NAMES[code]]),
  );
}

export async function startOnboarding(ctx: BotContext) {
  return reply(ctx, ctx.t.welcome);
}

export async function handleOnboardingMessage(ctx: BotContext, message: TelegramMessage) {
  const step = ctx.shop.onboardingStep;
  if (step === "NAME") {
    const name = message.text?.trim();
    if (!name || name.startsWith("/")) return reply(ctx, ctx.t.askBusinessNameAgain);
    const clean = name.replace(/\s+/g, " ").slice(0, 80);
    ctx.shop = await ctx.db.shop.update({
      where: { id: ctx.shop.id },
      data: { name: clean, onboardingStep: "CURRENCY" },
    });
    return reply(ctx, ctx.t.askCurrency(clean), currencyKeyboard());
  }
  if (step === "CURRENCY")
    return reply(ctx, ctx.t.askCurrency(ctx.shop.name ?? ""), currencyKeyboard());
  return reply(ctx, ctx.t.askLanguage, languageKeyboard());
}

export async function handleOnboardingChoice(ctx: BotContext, action: string, value: string) {
  if (action === "cur" && ctx.shop.onboardingStep === "CURRENCY" && isCurrency(value)) {
    ctx.shop = await ctx.db.shop.update({
      where: { id: ctx.shop.id },
      data: { currency: value, onboardingStep: "LANGUAGE" },
    });
    return reply(ctx, ctx.t.askLanguage, languageKeyboard());
  }
  if (action === "lang" && ctx.shop.onboardingStep === "LANGUAGE" && isLanguage(value)) {
    ctx.shop = await ctx.db.shop.update({
      where: { id: ctx.shop.id },
      data: { language: value, onboardingStep: "DONE" },
    });
    ctx.t = messages(value);
    return reply(ctx, ctx.t.onboardingDone(ctx.shop.name ?? ""));
  }
  return undefined;
}
