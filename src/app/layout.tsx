import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: {
    default: "SkinLens — Sunscreen labels in plain English",
    template: "%s · SkinLens",
  },
  description:
    "Read the full ingredient list of bestselling Indian sunscreens, understand what each ingredient does, and compare brand claims with what the formula actually supports.",
  applicationName: "SkinLens",
  keywords: [
    "sunscreen ingredients",
    "Indian sunscreens",
    "INCI list",
    "sunscreen claims",
    "skincare transparency",
  ],
  openGraph: {
    title: "SkinLens — Sunscreen labels in plain English",
    description:
      "Bestselling Indian sunscreens, every ingredient explained, and marketing claims checked against the formula.",
    type: "website",
    siteName: "SkinLens",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-cream text-ink">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-sm focus:font-bold focus:text-paper"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
