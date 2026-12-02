import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Pulsing "live" indicator. Decorative: always pair it with a text label. */
export function LiveDot({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("live-dot", className)} />;
}

/** Points for a 300×40 sparkline (about a KPI card's proportions), scaled to the data's min/max. */
export function sparkPoints(values: number[]): string {
  if (values.length === 0) return "";
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? 300 / (values.length - 1) : 0;
  return values
    .map((v, i) => `${(i * step).toFixed(1)},${(37 - ((v - min) / span) * 34).toFixed(1)}`)
    .join(" ");
}

/** Sparkline drawn in with stroke-dashoffset (pathLength=1). Decorative. */
export function Spark({
  values,
  className,
  delayMs = 0,
}: {
  values: number[];
  className?: string;
  delayMs?: number;
}) {
  return (
    <svg
      viewBox="0 0 300 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("h-8 w-full", className)}
    >
      <polyline
        points={sparkPoints(values)}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="spark-line"
        style={{ "--d": `${delayMs}ms` } as CSSProperties}
      />
    </svg>
  );
}

/** Horizontal progress bar that fills from the left (scaleX). `value` is 0..1. */
export function Progress({
  value,
  label,
  tone = "primary",
  delayMs = 0,
}: {
  value: number;
  label: string;
  tone?: "primary" | "warning" | "destructive";
  delayMs?: number;
}) {
  const color =
    tone === "warning" ? "bg-warning" : tone === "destructive" ? "bg-destructive" : "bg-primary";
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div role="img" aria-label={label} className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn("bar-fill h-full rounded-full", color)}
        style={{ width: `${pct}%`, "--d": `${delayMs}ms` } as CSSProperties}
      />
    </div>
  );
}

/** Vertical bar that grows from the baseline (scaleY). `value` is 0..1. */
export function Bar({
  value,
  className,
  delayMs = 0,
}: {
  value: number;
  className?: string;
  delayMs?: number;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div aria-hidden="true" className="flex h-full items-end">
      <div
        className={cn("bar-grow w-full rounded-t-md bg-primary", className)}
        style={{ height: `${pct}%`, "--d": `${delayMs}ms` } as CSSProperties}
      />
    </div>
  );
}
