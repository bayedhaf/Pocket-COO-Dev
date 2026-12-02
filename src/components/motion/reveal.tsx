import type { CSSProperties, ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Entrance animation for one element or a staggered group.
 * - mode "mount" (dashboard): rises in once when first rendered. React keeps the DOM
 *   node on re-render or data refresh, so the animation never replays.
 * - mode "scroll" (public site): reveals on scroll via CSS scroll-driven animation,
 *   with an IntersectionObserver fallback (see <RevealObserver>).
 * `index` staggers siblings by `step` ms (default 80).
 */
export function Reveal({
  as: Tag = "div",
  index = 0,
  step = 80,
  mode = "mount",
  effect = "rise",
  className,
  style,
  children,
  ...rest
}: {
  as?: ElementType;
  index?: number;
  step?: number;
  mode?: "mount" | "scroll";
  effect?: "rise" | "pop";
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
} & Partial<Record<`aria-${string}` | `data-${string}` | "id" | "role", string>>) {
  const motionClass =
    mode === "scroll" ? "reveal" : effect === "pop" ? "animate-pop" : "animate-rise";
  return (
    <Tag
      className={cn(motionClass, className)}
      style={{ "--d": `${index * step}ms`, "--i": index, ...style } as CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}
