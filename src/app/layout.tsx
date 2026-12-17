import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { isIndexable, siteOrigin } from "@/lib/siteUrl";
import localFont from "next/font/local";
import {
  Barlow_Condensed,
  Inter_Tight,
  Instrument_Serif,
} from "next/font/google";
import { V4Chrome } from "@/components/v4/V4Chrome";
import { site } from "@/content/site";
import "./globals.css";
import "@/styles/v4/v4.css";
import "@/styles/v4/compositions.css";

const sans = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-sans-v4",
  display: "swap",
});
const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-chapter",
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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  if (process.env.NODE_ENV === "development") {
    const [
      { validateContent },
      { certificates },
      { robotics },
      { openSource },
    ] = await Promise.all([
      import("@/content/validate"),
      import("@/content/certificates"),
      import("@/content/robotics"),
      import("@/content/openSource"),
    ]);
    for (const problem of validateContent(certificates, robotics, openSource)) {
      console.warn(problem);
    }
  }

  return (
    <html
      lang="en"
      className={`${mono.variable} ${sans.variable} ${serif.variable} ${display.variable}`}
    >
      <head>
        <link rel="preload" as="image" href={site.avatar.image} />
      </head>
      <body>
        <div className="v4" id="top">
          <a className="v4-skip" href="#main">
            Skip to content
          </a>
          {children}
        </div>
        <V4Chrome />
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
