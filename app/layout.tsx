import type { Metadata, Viewport } from "next";
import { Host_Grotesk, Inter } from "next/font/google";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_NAME, SITE_URL, THEME_KEY } from "@/lib/format";
import "./globals.css";

// latin-ext carries the rupee sign (₹), which appears on almost every page.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], display: "swap" });
const host = Host_Grotesk({ variable: "--font-host", subsets: ["latin", "latin-ext"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} — Jobs and hiring for every kind of work`, template: `%s | ${SITE_NAME}` },
  description:
    "Find jobs near you and apply with one reusable profile. Employers post a vacancy in minutes and manage every applicant in one place.",
  openGraph: { siteName: SITE_NAME, type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0f09" },
  ],
};

// Runs before the first paint so a saved dark theme never flashes light.
const applySavedTheme = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      // Links inside a page glide; moving to another page starts at the top at once.
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${host.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: applySavedTheme }} />
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <a
          href="#main"
          className="sr-only rounded-full bg-brand px-4 py-2 font-semibold text-brand-fg focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-30"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
