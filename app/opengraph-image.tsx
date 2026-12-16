import { ImageResponse } from "next/og";
import { drawLogo, logoSvg } from "@/lib/brand";
import { SITE_NAME } from "@/lib/format";

// The picture shown when a wefikHire link is shared in chat apps and on social sites.
export const alt = `${SITE_NAME}: find work near you, hire without the hassle`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const { width, height } = drawLogo("horizontal", "reversed");
const logo = `data:image/svg+xml;base64,${Buffer.from(logoSvg("horizontal", "reversed")).toString("base64")}`;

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
        <img src={logo} width={Math.round((width / height) * 110)} height={110} alt="" style={{ marginLeft: -10 }} />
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
