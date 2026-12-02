"use client";

import type { CSSProperties } from "react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

export interface SalesPoint {
  label: string;
  sales: number;
  salesText: string;
  best: boolean;
}

const config = { sales: { label: "Sales", color: "var(--primary)" } } satisfies ChartConfig;

interface ShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
  payload?: SalesPoint;
}

/** Rounded-top bar that grows from the baseline (CSS), 100ms stagger per bar. */
function GrowingBar({ x = 0, y = 0, width = 0, height = 0, index = 0, payload }: ShapeProps) {
  if (height <= 0) return null;
  const r = Math.min(6, width / 2, height);
  const d = `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
  return (
    <path
      d={d}
      className="bar-grow chart-bar"
      fill={payload?.best ? "var(--primary)" : "url(#sales-muted)"}
      style={{ "--d": `${index * 100}ms` } as CSSProperties}
    />
  );
}

/**
 * Daily sales for the last 14 days. Recharts' own animation is off; bars grow with the
 * shared CSS `grow` keyframe, so reduced motion shows them at full height immediately.
 */
export function SalesChart({ points }: { points: SalesPoint[] }) {
  return (
    <ChartContainer
      config={config}
      className="aspect-auto h-56 w-full [&_.chart-bar:hover]:brightness-125"
    >
      <BarChart data={points} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="sales-muted" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.55} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.15} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeOpacity={0.4} />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          interval="preserveStartEnd"
          minTickGap={12}
        />
        <ChartTooltip
          cursor={{ fill: "var(--card-hover)" }}
          content={
            <ChartTooltipContent
              hideIndicator
              formatter={(_value, _name, item) => (
                <span className="font-medium tabular-nums">
                  {(item.payload as SalesPoint).salesText}
                </span>
              )}
            />
          }
        />
        <Bar dataKey="sales" isAnimationActive={false} shape={<GrowingBar />} />
      </BarChart>
    </ChartContainer>
  );
}
