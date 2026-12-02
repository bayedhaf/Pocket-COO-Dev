import type { CSSProperties } from "react";

/** Two soft gradient blobs drifting behind the content. Decorative only. */
export function Ambient() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="blob -top-56 -left-48 size-[44rem]"
        style={{ "--blob-color": "var(--blob-a)" } as CSSProperties}
      />
      <div
        className="blob top-1/4 -right-56 size-[48rem]"
        style={
          {
            "--blob-color": "var(--blob-b)",
            animationDuration: "16s",
            animationDelay: "-4s",
          } as CSSProperties
        }
      />
    </div>
  );
}
