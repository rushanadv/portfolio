import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { isIndexable, siteOrigin } from "@/lib/siteUrl";
import localFont from "next/font/local";
import { Inter_Tight, Instrument_Serif } from "next/font/google";
import { LegacyChrome } from "@/components/shell/LegacyChrome";
import { V4Chrome } from "@/components/v4/V4Chrome";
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
import "@/styles/12-v3-stage.css";

const display = localFont({
  src: "../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2",
  weight: "200 900",
  variable: "--font-display",
  display: "swap",
});
const sans = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-sans-v4",
  display: "swap",
});
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif-v4",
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
  title: {
    default: `${site.name} — ${site.role}`,
    template: `%s | ${site.name}`,
  },
  description: site.tagline,
  robots: { index: isIndexable, follow: isIndexable },
  openGraph: {
    type: "profile",
    siteName: site.name,
    title: `${site.name} — ${site.role}`,
    description: site.tagline,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${mono.variable} ${sans.variable} ${serif.variable}`}
    >
      <body>
        {children}
        <V4Chrome />
        <LegacyChrome />
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
