import type { MetadataRoute } from "next";
import { COLORS } from "@/lib/brand";
import { SITE_NAME } from "@/lib/format";

// Lets a phone add the site to its home screen with the right name and icon.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: "Find work near you. Hire without the hassle.",
    start_url: "/",
    display: "standalone",
    background_color: COLORS.deep,
    theme_color: COLORS.deep,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
