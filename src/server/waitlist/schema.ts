import { z } from "zod";

/**
 * Waitlist form input. "contact" is an email address or a phone number; it is
 * normalised (lower-case email, phone without spaces or dashes) so duplicates match.
 */
const PHONE = /^\+?[0-9][0-9\s().-]{6,19}$/;
const isEmail = (value: string) => z.email().safeParse(value.toLowerCase()).success;
const isPhone = (value: string) => PHONE.test(value);

export const waitlistSchema = z
  .object({
    contact: z
      .string()
      .trim()
      .min(1, "contact_required")
      .max(120, "contact_invalid")
      .refine((v) => (v.includes("@") ? isEmail(v) : isPhone(v)), "contact_invalid"),
    country: z.string().trim().min(2, "country_required").max(60, "country_required"),
    language: z.string().trim().min(2, "language_required").max(40, "language_required"),
    // Honeypot: people leave it empty; bots that fill every field are refused.
    website: z.string().max(0, "spam").optional(),
  })
  .transform(({ contact, country, language }) =>
    contact.includes("@")
      ? { contact: contact.toLowerCase(), contactType: "EMAIL" as const, country, language }
      : {
          contact: contact.replace(/[\s().-]/g, ""),
          contactType: "PHONE" as const,
          country,
          language,
        },
  );

export type WaitlistInput = z.infer<typeof waitlistSchema>;

/** Field → message key, for showing errors next to the inputs. */
export function waitlistErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return errors;
}
