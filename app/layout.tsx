import type { Metadata, Viewport } from "next";
import "@fontsource/elsie/latin-400.css";
import "@fontsource/amatic-sc/latin-700.css";
import "@fontsource-variable/figtree/index.css";
import "./globals.css";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Jenaya: handmade crochet from Pakistan", template: "%s | Jenaya" },
  description: "Plushies, bags, charms and baby shoes, crocheted by hand in Pakistan.",
  openGraph: { type: "website", siteName: "Jenaya", locale: "en_PK", images: ["/assets/share.jpg"] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#fcf9f0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
