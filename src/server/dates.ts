/**
 * Calendar helpers. Business dates (due dates, "today", weeks) are plain YYYY-MM-DD
 * strings in the app's timezone; they are stored as midnight-UTC DateTimes.
 */
export const DEFAULT_TIMEZONE = "Africa/Addis_Ababa";

export function appTimezone(): string {
  return process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
}

/** YYYY-MM-DD for `now` as seen in `timeZone`. */
export function localDate(now: Date, timeZone = appTimezone()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function weekdayName(date: string): string {
  return new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(
    dateFromKey(date),
  );
}

export function dateFromKey(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export function keyFromDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = dateFromKey(date);
  d.setUTCDate(d.getUTCDate() + days);
  return keyFromDate(d);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((dateFromKey(to).getTime() - dateFromKey(from).getTime()) / 86_400_000);
}

/** A due date is valid when it is a real date from today up to one year ahead. */
export function isValidDueDate(due: string, today: string): boolean {
  const parsed = dateFromKey(due);
  if (Number.isNaN(parsed.getTime()) || keyFromDate(parsed) !== due) return false;
  const diff = daysBetween(today, due);
  return diff >= 0 && diff <= 366;
}

/** Monday..Sunday week containing `date`. */
export function weekRange(date: string): { start: string; end: string } {
  const day = dateFromKey(date).getUTCDay(); // 0 = Sunday
  const offset = day === 0 ? -6 : 1 - day;
  const start = addDays(date, offset);
  return { start, end: addDays(start, 6) };
}

/** Start of the given local date as a UTC instant (for createdAt/occurredAt filters). */
export function startOfLocalDay(date: string, timeZone = appTimezone()): Date {
  const utcMidnight = dateFromKey(date);
  const offsetMs = zoneOffsetMs(utcMidnight, timeZone);
  return new Date(utcMidnight.getTime() - offsetMs);
}

function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - instant.getTime();
}

/** Short human date, e.g. "Fri 5 Dec". */
export function formatDay(date: string, locale = "en"): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(dateFromKey(date));
}

/** True for a real date between one year ago and today (e.g. a receipt date). */
export function isRecentPastDate(date: string, today: string): boolean {
  const parsed = dateFromKey(date);
  if (Number.isNaN(parsed.getTime()) || keyFromDate(parsed) !== date) return false;
  const age = daysBetween(date, today);
  return age >= 0 && age <= 366;
}
