import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { Analytics } from "@/components/marketing/analytics";
import { Ambient } from "@/components/motion/ambient";
import { RevealObserver } from "@/components/motion/reveal-observer";
import { ThemeToggle } from "@/components/theme-toggle";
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
    <div className="relative flex flex-1 flex-col">
      <Ambient />
      <RevealObserver />
      <a
        href="#main"
        className="fixed top-2 left-2 z-50 inline-flex min-h-11 -translate-y-24 items-center rounded-full border bg-background px-4 font-medium focus:translate-y-0"
      >
        {copy.nav.skip}
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/75 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="flex min-h-11 items-center gap-2 font-semibold">
            <BrandMark />
            Pocket COO
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm">
            <Link
              href="/#how"
              className="hidden min-h-11 items-center rounded-full px-3 text-muted-foreground transition-colors duration-200 hover:text-foreground md:inline-flex"
            >
              {copy.nav.howItWorks}
            </Link>
            <Link
              href="/#pricing"
              className="hidden min-h-11 items-center rounded-full px-3 text-muted-foreground transition-colors duration-200 hover:text-foreground md:inline-flex"
            >
              {copy.nav.pricing}
            </Link>
            <Link
              href="/#faq"
              className="hidden min-h-11 items-center rounded-full px-3 text-muted-foreground transition-colors duration-200 hover:text-foreground md:inline-flex"
            >
              {copy.nav.faq}
            </Link>
            <ThemeToggle />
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
          <div className="space-y-1">
            <p>
              © {new Date().getFullYear()} {copy.footer.rights}
            </p>
            <p>{copy.footer.ceo}</p>
          </div>
          <nav aria-label="Legal" className="flex flex-wrap gap-4">
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center hover:text-foreground"
            >
              {copy.footer.privacy}
            </Link>
            <Link href="/terms" className="inline-flex min-h-11 items-center hover:text-foreground">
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
