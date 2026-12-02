import { signOutAction } from "@/app/actions";
import { DashboardNav } from "@/components/dashboard/nav";
import { Button } from "@/components/ui/button";
import { requireShopDb } from "@/server/auth/session";
import { getShop } from "@/server/dashboard/queries";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const db = await requireShopDb();
  const shop = await getShop(db);
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3">
          <div className="flex items-center justify-between gap-4">
            <p className="font-semibold">
              Pocket COO{" "}
              <span className="font-normal text-muted-foreground">· {shop.name ?? "My shop"}</span>
            </p>
            <form action={signOutAction}>
              <Button type="submit" variant="ghost" size="sm">
                Sign out
              </Button>
            </form>
          </div>
          <DashboardNav />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
