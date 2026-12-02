// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DashboardSkeleton, EmptyState, ErrorState } from "./parts";

describe("dashboard states", () => {
  it("loading shows a busy skeleton, never a blank screen", () => {
    const { container } = render(<DashboardSkeleton />);
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();
    expect(screen.getByText("Loading…")).toBeDefined();
    expect(container.querySelectorAll(".shimmer").length).toBeGreaterThan(4);
  });

  it("empty state shows a title and guidance", () => {
    render(<EmptyState title="No sales yet">Send a sale to the bot.</EmptyState>);
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("No sales yet");
    expect(status.textContent).toContain("Send a sale to the bot.");
  });

  it("error state explains the problem and retries", () => {
    const retry = vi.fn();
    render(<ErrorState onRetry={retry} />);
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
