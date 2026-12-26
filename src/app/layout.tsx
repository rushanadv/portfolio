import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import localFont from "next/font/local";
import { Experience } from "@/components/Experience";
import { Header } from "@/components/Header";
import { Plug } from "@/components/Plug";
import { Station } from "@/components/Station";
import { site } from "@/content/site";
import { getGithubContributions } from "@/lib/githubContributions";
import { isIndexable, siteOrigin } from "@/lib/siteUrl";
import "./globals.css";

const poured = localFont({
  src: "../../node_modules/@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2",
  // It has one weight and one width. This keeps browsers from faking others.
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  variable: "--font-poured",
  display: "swap",
});

const plain = localFont({
  src: "../../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  variable: "--font-plain",
  display: "swap",
});

const title = `${site.name}, ${site.role.toLowerCase()}`;

export const metadata: Metadata = {
  metadataBase: siteOrigin,
  title: { default: title, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.name, url: siteOrigin }],
  creator: site.name,
  robots: {
    index: isIndexable,
    follow: isIndexable,
    "max-image-preview": "large",
  },
  openGraph: {
    type: "website",
    siteName: site.name,
    title,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#cbd5df" };

// Refresh the commit landscape once an hour.
export const revalidate = 3600;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const calendar = await getGithubContributions();
  return (
    <html
      lang="en"
      className={`${poured.variable} ${plain.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Decide before first paint, so the pinned layout never shifts the page. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              'matchMedia("(prefers-reduced-motion: reduce)").matches||(document.documentElement.classList.add("exp"),location.pathname==="/"&&!location.hash&&document.documentElement.classList.add("loading"))',
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Experience
          start={calendar?.days[0].date ?? "2026-01-01"}
          counts={calendar?.days.map(({ count }) => count) ?? []}
        />
        <Header />
        <Plug />
        <Station />
        {children}
        {process.env.VERCEL === "1" && <Analytics />}
      </body>
    </html>
  );
}
