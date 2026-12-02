import { ImageResponse } from "next/og";
import { siteCopy } from "@/lib/site";

export const alt = "Pocket COO: run your business from a chat message";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview: headline plus a chat bubble, no external assets. */
export default function OpengraphImage() {
  const copy = siteCopy();
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "#0b0b0b",
        color: "#fafafa",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ fontSize: 34, fontWeight: 700, opacity: 0.8 }}>Pocket COO</div>
      <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.1, maxWidth: 900 }}>
        {copy.hero.headline}
      </div>
      <div
        style={{
          alignSelf: "flex-end",
          background: "#d9fdd3",
          color: "#111",
          borderRadius: 28,
          padding: "20px 28px",
          fontSize: 30,
          maxWidth: 760,
        }}
      >
        {copy.mockup.user}
      </div>
    </div>,
    size,
  );
}
