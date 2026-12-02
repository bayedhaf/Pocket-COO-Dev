import type { Metadata } from "next";
import { siteCopy } from "@/lib/site";

export function generateMetadata(): Metadata {
  return { title: `${siteCopy().legal.termsTitle} · Pocket COO` };
}

export default function TermsPage() {
  const { legal } = siteCopy();
  return (
    <article className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-3xl font-bold tracking-tight">{legal.termsTitle}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{legal.updated}</p>
      <div className="mt-8 whitespace-pre-line leading-7">{legal.termsBody}</div>
    </article>
  );
}
