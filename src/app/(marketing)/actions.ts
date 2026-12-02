"use server";

import { headers } from "next/headers";
import { getEnv } from "@/server/env";
import { logger, reportError } from "@/server/logger";
import { hashIp, joinWaitlist } from "@/server/system/waitlist";
import { waitlistErrors, waitlistSchema } from "@/server/waitlist/schema";

export interface WaitlistState {
  status: "idle" | "success" | "already_joined" | "rate_limited" | "invalid" | "error";
  /** Field → message key (see site.waitlist.errors). */
  errors?: Record<string, string>;
}

/** Waitlist sign-up: validate with zod, rate limit per (hashed) IP, save. */
export async function joinWaitlistAction(
  _prev: WaitlistState,
  formData: FormData,
): Promise<WaitlistState> {
  const parsed = waitlistSchema.safeParse({
    contact: formData.get("contact") ?? "",
    country: formData.get("country") ?? "",
    language: formData.get("language") ?? "",
    website: formData.get("website") ?? "",
  });
  if (!parsed.success) return { status: "invalid", errors: waitlistErrors(parsed.error) };

  try {
    const forwarded = (await headers()).get("x-forwarded-for") ?? "";
    const ip = forwarded.split(",")[0]?.trim() || (await headers()).get("x-real-ip") || "unknown";
    const result = await joinWaitlist(parsed.data, hashIp(ip, getEnv().SESSION_SECRET), new Date());
    logger.info("waitlist_join", { result, contactType: parsed.data.contactType });
    return { status: result === "saved" ? "success" : result };
  } catch (error) {
    await reportError("waitlist_join_failed", error);
    return { status: "error" };
  }
}
