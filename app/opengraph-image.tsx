import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/format";

// The picture shown when a wefikHire link is shared in chat apps and on social sites.
export const alt = `${SITE_NAME}: find work near you, hire without the hassle`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#121f04",
          color: "#eef4de",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 44, fontWeight: 600 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "#a3e635",
              color: "#0f1a05",
              fontWeight: 700,
            }}
          >
            w
          </div>
          <div style={{ display: "flex" }}>
            wefik<span style={{ color: "#a3e635" }}>Hire</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 84, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2 }}>Find work near you.</div>
          <div style={{ fontSize: 84, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, color: "#a3e635" }}>
            Hire without the hassle.
          </div>
        </div>
        <div style={{ fontSize: 30, color: "#c9d3b4" }}>Free for job seekers. Every kind of work.</div>
      </div>
    ),
    size,
  );
}
