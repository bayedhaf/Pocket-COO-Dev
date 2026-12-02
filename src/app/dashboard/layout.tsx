import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions";
import { BrandMark } from "@/components/brand-mark";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { DashboardNav } from "@/components/dashboard/nav";
import { Ambient } from "@/components/motion/ambient";
import { LiveDot } from "@/components/motion/primitives";
import { Reveal } from "@/components/motion/reveal";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { requireShopDb } from "@/server/auth/session";
import { getShop } from "@/server/dashboard/queries";

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "PC"
  );
}

async function botIsLive(db: Awaited<ReturnType<typeof requireShopDb>>): Promise<boolean> {
  const last = await db.messageLog.findFirst({
    where: { direction: "IN", processedAt: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return last !== null && Date.now() - last.createdAt.getTime() < 24 * 60 * 60 * 1000;
}

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const db = await requireShopDb();
  const [shop, live] = await Promise.all([getShop(db), botIsLive(db)]);
  const name = shop.name ?? "My shop";

  return (
    <div className="relative flex flex-1">
      <Ambient />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r bg-card/70 p-4 backdrop-blur lg:flex">
        <Reveal className="mb-6 flex items-center gap-2 px-2 pt-1 font-semibold">
          <BrandMark />
          Pocket COO
        </Reveal>
        <DashboardNav />
        <form action={signOutAction} className="mt-auto">
          <Button
            type="submit"
            variant="ghost"
            className="w-full justify-start text-muted-foreground"
          >
            <LogOut aria-hidden="true" /> Sign out
          </Button>
        </form>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[232px]">
        <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <MobileNav />
            <div className="min-w-0 flex-1">
              <Reveal as="p" className="truncate font-semibold">
                Hello, {name}
              </Reveal>
              <Reveal as="p" index={1} className="truncate text-sm text-muted-foreground">
                Here’s your business at a glance.
              </Reveal>
            </div>
            <span className="hidden items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium sm:inline-flex">
              {live ? (
                <LiveDot />
              ) : (
                <span aria-hidden="true" className="size-2 rounded-full bg-muted-foreground" />
              )}
              {live ? "Bot is live" : "Bot is idle"}
            </span>
            <ThemeToggle />
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-violet text-sm font-semibold text-primary-foreground"
            >
              {initials(name)}
            </span>
            <form action={signOutAction} className="lg:hidden">
              <Button type="submit" variant="ghost" size="icon" aria-label="Sign out">
                <LogOut aria-hidden="true" />
              </Button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      </div>
    </div>
  );
}
