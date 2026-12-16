import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/format";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: [
        "/employer",
        "/candidate",
        "/account",
        "/admin",
        "/notifications",
        "/files/",
        "/sign-in",
        "/sign-up",
        "/forgot-password",
        "/reset-password",
        "/api/",
      ] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
