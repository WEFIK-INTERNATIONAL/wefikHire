import { ImageResponse } from "next/og";

// The home-screen icon on phones: the Hi mark on deep green.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M 4 60 L 4 12 A 8 8 0 0 1 12 4 L 20 4 L 20 24 L 32 24 L 32 36 L 20 36 L 20 60 Z" fill="#eef4de"/><path d="M 60 60 L 60 12 A 8 8 0 0 0 52 4 L 44 4 L 44 24 L 32 24 L 32 36 L 44 36 L 44 60 Z" fill="#a3e635"/></svg>`;
const src = `data:image/svg+xml;base64,${Buffer.from(SVG).toString("base64")}`;

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#121f04",
          borderRadius: 40,
        }}
      >
        <img src={src} alt="" style={{ width: 140, height: 140 }} />
      </div>
    ),
    size,
  );
}
