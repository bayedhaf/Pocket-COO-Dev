import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type CountToken =
  { kind: "text"; text: string } | { kind: "group"; value: number; pad: boolean };

/**
 * Splits a formatted number ("4,500.50 Br") into animatable integer digit groups and
 * static text. Digits after the decimal point and groups that aren't 3 digits wide
 * (after the first) stay static.
 */
export function countTokens(text: string): CountToken[] {
  const tokens: CountToken[] = [];
  let afterDecimal = false;
  let firstGroup = true;
  for (const piece of text.split(/(\d+)/)) {
    if (piece === "") continue;
    if (!/^\d+$/.test(piece)) {
      if (piece.includes(".")) afterDecimal = true;
      tokens.push({ kind: "text", text: piece });
      continue;
    }
    if (afterDecimal || (!firstGroup && piece.length !== 3)) {
      tokens.push({ kind: "text", text: piece });
    } else {
      tokens.push({ kind: "group", value: Number(piece), pad: !firstGroup });
      firstGroup = false;
    }
  }
  return tokens;
}

/**
 * Counts up from 0 to the final formatted value with a CSS @property integer counter
 * (no JavaScript). Screen readers get the final text; the animated copy is aria-hidden.
 * Under reduced motion, or without @property support, it shows the final value at once.
 */
export function CountUp({
  text,
  delayMs = 0,
  className,
}: {
  text: string;
  delayMs?: number;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" data-final={text}>
        {countTokens(text).map((token, i) =>
          token.kind === "text" ? (
            <span key={i}>{token.text}</span>
          ) : (
            <span
              key={i}
              data-count-group=""
              className={cn("count-group", token.pad && "pad3")}
              style={{ "--to": token.value, "--d": `${delayMs}ms` } as CSSProperties}
            />
          ),
        )}
      </span>
    </span>
  );
}
