import { CountUp } from "@/components/motion/count-up";
import { Spark } from "@/components/motion/primitives";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";

export type Tone = "primary" | "warning" | "violet" | "destructive";

const TONE_TEXT: Record<Tone, string> = {
  primary: "text-primary",
  warning: "text-warning",
  violet: "text-violet",
  destructive: "text-destructive",
};

/** KPI card: number counts up, a chip explains the change in words, spark draws in. */
export function KpiCard({
  index,
  label,
  value,
  chip,
  chipTone,
  spark,
  sparkLabel,
  tone,
}: {
  index: number;
  label: string;
  value: string;
  chip: string;
  chipTone: "good" | "bad" | "neutral";
  spark: number[];
  sparkLabel: string;
  tone: Tone;
}) {
  return (
    <Reveal
      as="article"
      index={index}
      className="lift flex flex-col gap-3 rounded-[20px] border bg-card p-5 hover:bg-card-hover"
      aria-label={label}
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">{label}</h2>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-medium",
            chipTone === "good" && "bg-primary-soft text-primary",
            chipTone === "bad" && "bg-destructive/15 text-destructive",
            chipTone === "neutral" && "bg-muted text-muted-foreground",
          )}
        >
          {chip}
        </span>
      </div>
      <p className="text-2xl font-semibold tracking-tight sm:text-3xl">
        <CountUp text={value} delayMs={index * 80} />
      </p>
      <div className={TONE_TEXT[tone]}>
        <Spark values={spark} delayMs={index * 80} />
        <p className="sr-only">{sparkLabel}</p>
      </div>
    </Reveal>
  );
}
