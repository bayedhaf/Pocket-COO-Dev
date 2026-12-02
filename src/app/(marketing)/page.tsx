import { ChatMockup } from "@/components/marketing/chat-mockup";
import { WaitlistForm } from "@/components/marketing/waitlist-form";
import { buttonVariants } from "@/components/ui/button";
import { siteCopy, telegramUrl } from "@/lib/site";
import { messages } from "@/server/i18n";
import { getEnv } from "@/server/env";

function Section({
  id,
  title,
  children,
  muted = false,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={muted ? "scroll-mt-14 bg-muted/40" : "scroll-mt-14"}
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
        <h2
          id={id ? `${id}-title` : undefined}
          className="mb-8 text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}

export default function LandingPage() {
  const copy = siteCopy();
  const buttons = messages(getEnv().DEFAULT_LANGUAGE).buttons;
  const telegram = telegramUrl();
  const big = "h-11 px-5 text-base";

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-2">
        <div>
          <p className="mb-3 text-sm font-medium text-muted-foreground">{copy.hero.eyebrow}</p>
          <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            {copy.hero.headline}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">{copy.hero.body}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={telegram} className={buttonVariants({ size: "lg", className: big })}>
              {copy.hero.primary}
            </a>
            <a
              href="#how"
              className={buttonVariants({ size: "lg", variant: "outline", className: big })}
            >
              {copy.hero.secondary}
            </a>
          </div>
        </div>
        <ChatMockup copy={copy.mockup} buttons={buttons} />
      </section>

      <Section id="everywhere" title={copy.everywhere.title} muted>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {copy.everywhere.items.map((item) => (
            <li key={item.title}>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-1 text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="how" title={copy.how.title}>
        <ol className="grid gap-6 sm:grid-cols-3">
          {copy.how.steps.map((step, i) => (
            <li key={step.title} className="rounded-xl border p-5">
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                {i + 1}
              </span>
              <h3 className="mt-3 font-semibold">{step.title}</h3>
              <p className="mt-1 text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="features" title={copy.features.title} muted>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {copy.features.items.map((item) => (
            <li key={item.title} className="rounded-xl border bg-background p-5">
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-1 text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 rounded-xl border-l-4 border-primary bg-background p-5 text-lg font-medium">
          {copy.trust}
        </p>
      </Section>

      <Section id="pricing" title={copy.pricing.title}>
        <div className="max-w-md rounded-2xl border p-6">
          <h3 className="text-lg font-semibold">{copy.pricing.planName}</h3>
          <p className="mt-2 text-2xl font-bold">{copy.pricing.price}</p>
          <p className="mt-2 text-sm text-muted-foreground">{copy.pricing.note}</p>
          <p className="mt-5 text-sm font-medium">{copy.pricing.includes}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {copy.pricing.list.map((item) => (
              <li key={item}>✓ {item}</li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <a href={telegram} className={buttonVariants({ className: "h-10" })}>
              {copy.hero.primary}
            </a>
            <a
              href="#waitlist"
              className={buttonVariants({ variant: "outline", className: "h-10" })}
            >
              {copy.pricing.waitlist}
            </a>
          </div>
        </div>
      </Section>

      <Section id="faq" title={copy.faq.title} muted>
        <div className="max-w-3xl divide-y rounded-xl border bg-background">
          {copy.faq.items.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="cursor-pointer list-none font-medium marker:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.q}
                  <span
                    aria-hidden="true"
                    className="text-muted-foreground transition group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-2 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <Section id="waitlist" title={copy.waitlist.title}>
        <div className="max-w-xl">
          <p className="mb-6 text-muted-foreground">{copy.waitlist.body}</p>
          <WaitlistForm copy={copy.waitlist} />
        </div>
      </Section>
    </>
  );
}
