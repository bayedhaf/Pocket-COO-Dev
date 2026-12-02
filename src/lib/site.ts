import { getEnv } from "@/server/env";
import { messages } from "@/server/i18n";

/** Public-site helpers: copy for the deployment's language and outbound links. */
export function siteCopy() {
  return messages(getEnv().DEFAULT_LANGUAGE).site;
}

export function siteUrl(path = "/"): string {
  return new URL(path, getEnv().APP_URL).toString();
}

/** t.me link for the bot, or the waitlist anchor when no bot username is configured. */
export function telegramUrl(): string {
  const username = getEnv().TELEGRAM_BOT_USERNAME;
  return username ? `https://t.me/${username}` : "/#waitlist";
}
