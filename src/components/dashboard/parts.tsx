import { Inbox, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/reveal";
import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <Reveal as="h1" className="text-2xl font-semibold tracking-tight">
          {title}
        </Reveal>
        {description && (
          <Reveal as="p" index={1} className="text-sm text-muted-foreground">
            {description}
          </Reveal>
        )}
      </div>
      {actions && <Reveal index={1}>{actions}</Reveal>}
    </div>
  );
}

/** Designed empty state: icon, title, short guidance and an optional action. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Reveal
      role="status"
      className="flex flex-col items-center gap-3 rounded-[20px] border border-dashed bg-card/60 px-6 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary"
      >
        <Inbox className="size-5" />
      </span>
      <p className="font-semibold">{title}</p>
      <div className="max-w-sm text-sm text-muted-foreground">{children}</div>
      {action}
    </Reveal>
  );
}

/** Designed error state used by the dashboard error boundary. */
export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[20px] border border-destructive/40 bg-card px-6 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-destructive/15 text-destructive"
      >
        <TriangleAlert className="size-5" />
      </span>
      <p className="font-semibold">Something went wrong</p>
      <p className="max-w-sm text-sm text-muted-foreground">
        We couldn’t load this page. Your data is safe.
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-11 items-center rounded-full border border-border-strong px-5 text-sm font-medium hover:bg-card-hover"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/** Skeleton shaped like the dashboard, so loading never shows a blank screen. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading…</p>
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-[20px]" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-[20px] lg:col-span-2" />
        <Skeleton className="h-72 rounded-[20px]" />
      </div>
    </div>
  );
}

/** Section card used across dashboard pages. */
export function Panel({
  title,
  index = 0,
  className,
  children,
}: {
  title: string;
  index?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Reveal
      as="section"
      index={index}
      aria-label={title}
      className={`rounded-[20px] border bg-card p-5 ${className ?? ""}`}
    >
      <h2 className="mb-4 font-semibold">{title}</h2>
      {children}
    </Reveal>
  );
}
