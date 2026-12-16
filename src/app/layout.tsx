import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { isIndexable, siteOrigin } from "@/lib/siteUrl";
import localFont from "next/font/local";
import { AudioExperience } from "@/components/shell/AudioExperience";
import { EyeFavicon } from "@/components/fx/EyeFavicon";
import { InterfacePolish } from "@/components/shell/InterfacePolish";
import { site } from "@/content/site";
import "./globals.css";
// Styles are split by area but must load in this order (the cascade depends on it).
import "@/styles/02-gate-and-hero.css";
import "@/styles/03-scroll-worlds.css";
import "@/styles/04-stack-and-career.css";
import "@/styles/05-about-dossier.css";
import "@/styles/06-band-contact-flow.css";
import "@/styles/07-vault.css";
import "@/styles/08-about-statement.css";
import "@/styles/09-polish-and-404.css";
import "@/styles/10-interaction-fx.css";
import "@/styles/11-signal-object.css";
import "@/styles/12-negative.css";

const display = localFont({
  src: "../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2",
  weight: "200 900",
  variable: "--font-display",
  display: "swap",
});
const mono = localFont({
  src: "../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: siteOrigin,
  title: { default: `SIGNAL — ${site.name}`, template: "%s | SIGNAL" },
  description: site.tagline,
  robots: { index: isIndexable, follow: isIndexable },
  openGraph: {
    type: "profile",
    siteName: "SIGNAL",
    title: `SIGNAL — ${site.name}`,
    description: site.tagline,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body>
        {children}
        <AudioExperience />
        <InterfacePolish />
        <EyeFavicon />
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
