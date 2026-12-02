import { randomBytes } from "node:crypto";

/** Matching key for names: "  Abebe  K. " -> "abebe k." */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Display form: trims and collapses spaces, capitalises the first letter. */
export function displayName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

const CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Short, unambiguous public code for customer deep links (not a secret). */
export function publicCode(length = 8): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}
