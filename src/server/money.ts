/**
 * Money is always an integer count of minor units (e.g. santim for ETB, cents for USD).
 * No floats are ever stored. To add a currency, add it to CURRENCIES.
 */
export const CURRENCIES = {
  ETB: { minorDigits: 2, symbol: "Br" },
  USD: { minorDigits: 2, symbol: "$" },
  KES: { minorDigits: 2, symbol: "KSh" },
} as const;

export type Currency = keyof typeof CURRENCIES;
export const SUPPORTED_CURRENCIES = Object.keys(CURRENCIES) as [Currency, ...Currency[]];

/** Largest amount a single Int column can hold (Postgres int4). */
export const MAX_MINOR = 2_147_483_647;

export function isCurrency(value: string): value is Currency {
  return value in CURRENCIES;
}

/**
 * Converts a decimal amount given as text ("4500", "4,500.5", "12.05") to minor units
 * using string arithmetic, so there is no floating-point rounding.
 * Returns null when the text is not a valid non-negative amount.
 */
export function parseToMinor(input: string | number, currency: Currency): number | null {
  const digits = CURRENCIES[currency].minorDigits;
  const text = String(input)
    .trim()
    .replace(/[,\s_]/g, "");
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const whole = match[1];
  const fraction = match[2] ?? "";
  if (fraction.length > digits) return null;
  const minor = Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, "0") || "0");
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) return null;
  return minor;
}

/** Formats minor units for display, e.g. 450000 ETB -> "4,500 Br". */
export function formatMoney(minor: number, currency: Currency, locale = "en"): string {
  const { minorDigits, symbol } = CURRENCIES[currency];
  const major = minor / 10 ** minorDigits;
  const hasFraction = minor % 10 ** minorDigits !== 0;
  const text = new Intl.NumberFormat(locale, {
    minimumFractionDigits: hasFraction ? minorDigits : 0,
    maximumFractionDigits: minorDigits,
  }).format(major);
  return `${text} ${symbol}`;
}

/** Plain decimal string for CSV export, e.g. 450050 -> "4500.50". */
export function minorToDecimalString(minor: number, currency: Currency): string {
  const digits: number = CURRENCIES[currency].minorDigits;
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / 10 ** digits);
  const fraction = String(abs % 10 ** digits).padStart(digits, "0");
  return digits === 0 ? `${sign}${whole}` : `${sign}${whole}.${fraction}`;
}
