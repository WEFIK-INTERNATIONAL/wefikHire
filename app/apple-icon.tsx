import { ImageResponse } from "next/og";

// The home-screen icon on phones: the Hi mark on deep green.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect x="9" y="12" width="12" height="44" rx="4" fill="#a3e635"/><polygon points="20,27 44,21 44,31 20,41" fill="#a3e635"/><rect x="43" y="21" width="12" height="35" rx="4" fill="#a3e635"/><circle cx="49" cy="11" r="6" fill="#a3e635"/></svg>`;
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
