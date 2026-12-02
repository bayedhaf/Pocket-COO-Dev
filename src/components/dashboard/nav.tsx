"use client";

import { LayoutDashboard, Package, ReceiptText, Settings, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/transactions", label: "Transactions", icon: ReceiptText },
  { href: "/dashboard/debts", label: "Debts", icon: Wallet },
  { href: "/dashboard/stock", label: "Stock", icon: Package },
  { href: "/dashboard/customers", label: "Customers", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
] as const;

/** Sidebar navigation; items rise in with a 70ms stagger the first time it mounts. */
export function DashboardNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard">
      <ul className="grid gap-1">
        {LINKS.map((link, i) => {
          const current = pathname === link.href;
          const Icon = link.icon;
          return (
            <Reveal as="li" key={link.href} index={i + 1} step={70}>
              <Link
                href={link.href}
                onClick={onNavigate}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-full px-4 text-sm font-medium transition-[background-color,color,transform] duration-200 hover:translate-x-1",
                  current
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:bg-card-hover hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                {link.label}
              </Link>
            </Reveal>
          );
        })}
      </ul>
    </nav>
  );
}
