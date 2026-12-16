import { ImageResponse } from "next/og";

// The home-screen icon on phones: the same "w" tile as app/icon.svg, as a PNG.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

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
          color: "#a3e635",
          fontSize: 130,
          fontWeight: 700,
        }}
      >
        w
      </div>
    ),
    size,
  );
}
