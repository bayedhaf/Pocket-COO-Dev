import { describe, expect, it } from "vitest";
import { waitlistErrors, waitlistSchema } from "./schema";

const base = { country: "Ethiopia", language: "English" };

describe("waitlist validation", () => {
  it("accepts and normalises emails and phone numbers", () => {
    expect(waitlistSchema.parse({ ...base, contact: " Owner@Shop.COM " })).toEqual({
      ...base,
      contact: "owner@shop.com",
      contactType: "EMAIL",
    });
    expect(waitlistSchema.parse({ ...base, contact: "+251 91-123 4567" })).toMatchObject({
      contact: "+251911234567",
      contactType: "PHONE",
    });
  });

  it("rejects bad contacts, missing fields and filled honeypots", () => {
    const bad = waitlistSchema.safeParse({ contact: "not an email", country: "", language: "x" });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      expect(waitlistErrors(bad.error)).toEqual({
        contact: "contact_invalid",
        country: "country_required",
        language: "language_required",
      });
    }
    const badEmail = waitlistSchema.safeParse({ ...base, contact: "a@b" });
    expect(!badEmail.success && waitlistErrors(badEmail.error)).toEqual({
      contact: "contact_invalid",
    });
    const badPhone = waitlistSchema.safeParse({ ...base, contact: "12" });
    expect(!badPhone.success && waitlistErrors(badPhone.error)).toEqual({
      contact: "contact_invalid",
    });
    expect(
      waitlistSchema.safeParse({ ...base, contact: "a@b.co", website: "http://spam" }).success,
    ).toBe(false);
  });
});
