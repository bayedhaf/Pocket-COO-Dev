"use client";

import { useState } from "react";

export interface ChartPoint {
  label: string;
  sales: number;
  expenses: number;
  salesText: string;
  expensesText: string;
}

const HEIGHT = 200;
const PAD_TOP = 12;
const PAD_BOTTOM = 28;
const PAD_LEFT = 80;
const BAR = 14;
const GAP = 2;

/** Rounded-top column anchored to the baseline (4px data-end radius). */
function columnPath(x: number, y: number, width: number, base: number): string {
  const h = base - y;
  if (h <= 0) return "";
  const r = Math.min(4, h, width / 2);
  return `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${base} Z`;
}

/**
 * Sales vs expenses per week. Two series in validated categorical colours, legend,
 * hover/focus tooltip per week, and a table view for screen readers and print.
 */
export function WeeklyChart({
  points,
  max,
  tickLabels,
}: {
  points: ChartPoint[];
  /** Scale maximum (from niceMax) and labels for the 0, half and max ticks. */
  max: number;
  tickLabels: [string, string, string];
}) {
  const [active, setActive] = useState<number | null>(null);
  const width = 640;
  const plotWidth = width - PAD_LEFT - 8;
  const band = plotWidth / points.length;
  const base = HEIGHT - PAD_BOTTOM;
  const y = (v: number) => base - (v / max) * (base - PAD_TOP);
  const ticks = [0, 0.5, 1];
  const focused = active === null ? null : points[active];

  return (
    <figure className="space-y-3">
      <div
        className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground"
        aria-hidden="true"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm" style={{ background: "var(--series-1)" }} /> Sales
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm" style={{ background: "var(--series-2)" }} /> Expenses
        </span>
      </div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label="Sales and expenses for the last 8 weeks. A table view follows."
        >
          {ticks.map((t, i) => (
            <g key={t}>
              <line
                x1={PAD_LEFT}
                x2={width - 8}
                y1={y(max * t)}
                y2={y(max * t)}
                className="stroke-border"
                strokeWidth={1}
              />
              <text
                x={PAD_LEFT - 8}
                y={y(max * t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-muted-foreground text-[11px]"
              >
                {tickLabels[i]}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const cx = PAD_LEFT + band * i + band / 2;
            const left = cx - BAR - GAP / 2;
            return (
              <g
                key={p.label}
                tabIndex={0}
                role="button"
                aria-label={`Week of ${p.label}: sales ${p.salesText}, expenses ${p.expensesText}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="outline-none focus-visible:[&>rect]:stroke-ring"
              >
                <rect
                  x={PAD_LEFT + band * i}
                  y={PAD_TOP}
                  width={band}
                  height={base - PAD_TOP}
                  fill="transparent"
                  strokeWidth={2}
                  rx={6}
                />
                <path
                  d={columnPath(left, y(p.sales), BAR, base)}
                  style={{
                    fill: "var(--series-1)",
                    opacity: active === null || active === i ? 1 : 0.45,
                  }}
                />
                <path
                  d={columnPath(cx + GAP / 2, y(p.expenses), BAR, base)}
                  style={{
                    fill: "var(--series-2)",
                    opacity: active === null || active === i ? 1 : 0.45,
                  }}
                />
                <text
                  x={cx}
                  y={HEIGHT - 8}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[11px]"
                >
                  {p.label}
                </text>
              </g>
            );
          })}
          <line
            x1={PAD_LEFT}
            x2={width - 8}
            y1={base}
            y2={base}
            className="stroke-muted-foreground"
            strokeWidth={1}
          />
        </svg>
        {focused && active !== null && (
          <div
            className="pointer-events-none absolute top-0 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
            style={{
              left: `${((PAD_LEFT + band * active + band / 2) / width) * 100}%`,
              transform: "translateX(-50%)",
            }}
          >
            <div className="font-medium">Week of {focused.label}</div>
            <div>Sales: {focused.salesText}</div>
            <div>Expenses: {focused.expensesText}</div>
          </div>
        )}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Show as table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-muted-foreground">
              <th className="py-1 font-medium">Week of</th>
              <th className="py-1 font-medium">Sales</th>
              <th className="py-1 font-medium">Expenses</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.label}>
                <td className="py-1">{p.label}</td>
                <td className="py-1">{p.salesText}</td>
                <td className="py-1">{p.expensesText}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
