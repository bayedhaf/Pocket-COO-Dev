import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@/components/marketing/analytics";
import { buttonVariants } from "@/components/ui/button";
import { siteCopy } from "@/lib/site";
import { getEnv } from "@/server/env";

export function generateMetadata(): Metadata {
  const copy = siteCopy();
  return {
    metadataBase: new URL(getEnv().APP_URL),
    title: copy.meta.title,
    description: copy.meta.description,
    openGraph: {
      title: copy.meta.title,
      description: copy.meta.description,
      type: "website",
      siteName: "Pocket COO",
    },
    twitter: {
      card: "summary_large_image",
      title: copy.meta.title,
      description: copy.meta.description,
    },
  };
}

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  const copy = siteCopy();
  return (
    <div className="flex flex-1 flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {copy.nav.skip}
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="font-semibold">
            Pocket COO
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm">
            <Link
              href="/#how"
              className="hidden rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block"
            >
              {copy.nav.howItWorks}
            </Link>
            <Link
              href="/#pricing"
              className="hidden rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block"
            >
              {copy.nav.pricing}
            </Link>
            <Link
              href="/#faq"
              className="hidden rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground sm:block"
            >
              {copy.nav.faq}
            </Link>
            <Link href="/login" className={buttonVariants({ variant: "outline" })}>
              {copy.nav.login}
            </Link>
          </nav>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {copy.footer.rights}
          </p>
          <nav aria-label="Legal" className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-foreground">
              {copy.footer.privacy}
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              {copy.footer.terms}
            </Link>
            <span>{copy.footer.contact}</span>
          </nav>
        </div>
      </footer>
      <Analytics />
    </div>
  );
}
