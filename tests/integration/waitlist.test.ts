import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { WAITLIST_LIMIT_PER_HOUR, hashIp, joinWaitlist } from "@/server/system/waitlist";
import { waitlistSchema } from "@/server/waitlist/schema";
import { resetDatabase } from "./db";

const now = new Date("2026-12-02T10:00:00Z");
const entry = (contact: string) =>
  waitlistSchema.parse({ contact, country: "Ethiopia", language: "English" });

describe("waitlist", () => {
  beforeEach(resetDatabase);

  it("saves a valid sign-up without the raw IP", async () => {
    const ipHash = hashIp("203.0.113.7", "salt");
    expect(await joinWaitlist(entry("Owner@Shop.com"), ipHash, now)).toBe("saved");
    const row = await prisma.waitlist.findFirstOrThrow();
    expect(row).toMatchObject({
      contact: "owner@shop.com",
      contactType: "EMAIL",
      country: "Ethiopia",
    });
    expect(row.ipHash).not.toContain("203.0.113.7");
  });

  it("treats the same contact twice as already joined", async () => {
    await joinWaitlist(entry("+251 911 234 567"), "ip1", now);
    expect(await joinWaitlist(entry("+251911234567"), "ip2", now)).toBe("already_joined");
    expect(await prisma.waitlist.count()).toBe(1);
  });

  it("rate limits sign-ups per IP per hour", async () => {
    for (let i = 0; i < WAITLIST_LIMIT_PER_HOUR; i += 1) {
      expect(await joinWaitlist(entry(`p${i}@x.com`), "same-ip", now)).toBe("saved");
    }
    expect(await joinWaitlist(entry("late@x.com"), "same-ip", now)).toBe("rate_limited");
    expect(await joinWaitlist(entry("other@x.com"), "other-ip", now)).toBe("saved");
    const anHourLater = new Date(now.getTime() + 61 * 60 * 1000);
    expect(await joinWaitlist(entry("later@x.com"), "same-ip", anHourLater)).toBe("saved");
  });
});
