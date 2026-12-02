"use client";

import { ErrorState } from "@/components/dashboard/parts";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState onRetry={reset} />;
}
