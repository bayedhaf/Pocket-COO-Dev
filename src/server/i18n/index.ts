import { en, type Messages } from "./en";

/**
 * Bot and dashboard copy, keyed by language code.
 * To add a language: create a file that exports an object typed `Messages`
 * (the compiler then lists every missing string) and register it here.
 */
const CATALOG = { en } satisfies Record<string, Messages>;

export type Language = keyof typeof CATALOG;
export const SUPPORTED_LANGUAGES = Object.keys(CATALOG) as [Language, ...Language[]];

export function isLanguage(value: string): value is Language {
  return value in CATALOG;
}

export function messages(language: string): Messages {
  return isLanguage(language) ? CATALOG[language] : CATALOG.en;
}

export const LANGUAGE_NAMES: Record<Language, string> = { en: "English" };

export type { Messages };
