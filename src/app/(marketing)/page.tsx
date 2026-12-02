import type { ReactNode } from "react";
import { ChatDemo } from "@/components/marketing/chat-demo";
import { WaitlistForm } from "@/components/marketing/waitlist-form";
import { Reveal } from "@/components/motion/reveal";
import { buttonVariants } from "@/components/ui/button";
import { siteCopy, telegramUrl } from "@/lib/site";
import { cn } from "@/lib/utils";
import { getEnv } from "@/server/env";
import { messages } from "@/server/i18n";

/** Section with a heading and lead that reveal on scroll; children stagger after them. */
function Section({
  id,
  title,
  lead,
  children,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="below-fold scroll-mt-16">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <Reveal
          mode="scroll"
          as="h2"
          id={`${id}-title`}
          className="text-3xl font-bold tracking-tight sm:text-4xl"
        >
          {title}
        </Reveal>
        {lead && (
          <Reveal
            mode="scroll"
            index={1}
            as="p"
            className="mt-3 max-w-2xl text-lg text-muted-foreground"
          >
            {lead}
          </Reveal>
        )}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

const card = "lift rounded-[20px] border bg-card p-6 [--lift:-5px] hover:bg-card-hover";

/** Headline with the highlighted phrase in gradient text. */
function Headline({ text, highlight }: { text: string; highlight: string }) {
  const at = text.indexOf(highlight);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="text-gradient">{highlight}</span>
      {text.slice(at + highlight.length)}
    </>
  );
}

export default function LandingPage() {
  const copy = siteCopy();
  const buttons = messages(getEnv().DEFAULT_LANGUAGE).buttons;
  const telegram = telegramUrl();
  const primaryCta = cn(buttonVariants({ size: "lg" }), "shine h-12 font-semibold");

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 sm:pt-20 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Reveal
            as="p"
            step={100}
            className="inline-flex items-center rounded-full border border-border-strong bg-primary-soft px-3 py-1 text-sm font-medium text-primary"
          >
            {copy.hero.eyebrow}
          </Reveal>
          <Reveal
            as="h1"
            index={1}
            step={100}
            className="mt-5 text-4xl font-bold tracking-tight text-balance sm:text-6xl"
          >
            <Headline text={copy.hero.headline} highlight={copy.hero.highlight} />
          </Reveal>
          <Reveal
            as="p"
            index={2}
            step={100}
            className="mt-5 max-w-xl text-lg text-muted-foreground"
          >
            {copy.hero.body}
          </Reveal>
          <Reveal index={3} step={100} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={telegram} className={primaryCta}>
              {copy.hero.primary}
            </a>
            <a
              href="#how"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "h-12 border-border-strong",
              )}
            >
              {copy.hero.secondary}
            </a>
          </Reveal>
        </div>
        <ChatDemo copy={copy.mockup} buttons={buttons} />
      </section>

      <Section id="everywhere" title={copy.everywhere.title}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {copy.everywhere.items.map((item, i) => (
            <Reveal mode="scroll" as="li" key={item.title} index={i + 2} className={card}>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-muted-foreground">{item.body}</p>
            </Reveal>
          ))}
        </ul>
      </Section>

      <Section id="how" title={copy.how.title}>
        <ol className="grid gap-4 sm:grid-cols-3">
          {copy.how.steps.map((step, i) => (
            <Reveal mode="scroll" as="li" key={step.title} index={i + 2} className={card}>
              <span
                aria-hidden="true"
                className="flex size-10 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary"
              >
                {i + 1}
              </span>
              <h3 className="mt-4 font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted-foreground">{step.body}</p>
            </Reveal>
          ))}
        </ol>
      </Section>

      <Section id="features" title={copy.features.title}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {copy.features.items.map((item, i) => (
            <Reveal mode="scroll" as="li" key={item.title} index={i + 2} className={card}>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-muted-foreground">{item.body}</p>
            </Reveal>
          ))}
        </ul>
        <Reveal
          mode="scroll"
          as="p"
          index={2}
          className="mt-10 rounded-[20px] border border-border-strong bg-primary-soft/60 p-6 text-lg font-medium"
        >
          {copy.trust}
        </Reveal>
      </Section>

      <Section id="pricing" title={copy.pricing.title}>
        <Reveal
          mode="scroll"
          index={2}
          className="max-w-md rounded-[20px] border-2 border-primary bg-card p-6 sm:p-8"
        >
          <h3 className="text-lg font-semibold">{copy.pricing.planName}</h3>
          <p className="mt-2 text-3xl font-bold tracking-tight">{copy.pricing.price}</p>
          <p className="mt-2 text-sm text-muted-foreground">{copy.pricing.note}</p>
          <p className="mt-6 text-sm font-medium">{copy.pricing.includes}</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {copy.pricing.list.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="text-primary">
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row">
            <a href={telegram} className={cn(buttonVariants(), "shine font-semibold")}>
              {copy.hero.primary}
            </a>
            <a
              href="#waitlist"
              className={cn(buttonVariants({ variant: "outline" }), "border-border-strong")}
            >
              {copy.pricing.waitlist}
            </a>
          </div>
        </Reveal>
      </Section>

      <Section id="faq" title={copy.faq.title}>
        <div className="max-w-3xl divide-y overflow-hidden rounded-[20px] border bg-card">
          {copy.faq.items.map((item, i) => (
            <Reveal mode="scroll" as="details" key={item.q} index={i + 2} className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-medium transition-colors duration-200 hover:bg-card-hover [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="text-xl text-primary transition-transform duration-200 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="px-6 pb-5 text-muted-foreground">{item.a}</p>
            </Reveal>
          ))}
        </div>
      </Section>

      <section
        id="waitlist"
        aria-labelledby="waitlist-title"
        className="below-fold scroll-mt-16 px-4 pb-20"
      >
        <Reveal
          mode="scroll"
          className="dark mx-auto max-w-6xl overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#064e3b] via-[#0b3b4a] to-[#1e3a8a] p-6 text-white sm:p-12"
        >
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 id="waitlist-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
                {copy.waitlist.title}
              </h2>
              <p className="mt-3 max-w-md text-lg text-white/85">{copy.waitlist.body}</p>
            </div>
            <WaitlistForm copy={copy.waitlist} />
          </div>
        </Reveal>
      </section>
    </>
  );
}
