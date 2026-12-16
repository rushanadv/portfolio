import type { Metadata } from "next";
import { site, socialLinks } from "@/content/site";
import { siteOrigin } from "@/lib/siteUrl";
import { getGithubContributions } from "@/lib/githubContributions";
import { getGithubStats } from "@/lib/githubStats";
import { V4Shell } from "@/components/v4/V4Shell";
import { Hero } from "@/components/v4/Hero";
import { About } from "@/components/v4/About";
import { Work } from "@/components/v4/Work";
import { Capabilities } from "@/components/v4/Capabilities";
import { Contact } from "@/components/v4/Contact";
import "@/styles/v4/v4.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Keep the contribution count in step with the hourly GitHub cache.
export const revalidate = 3600;

export default async function Home() {
  const [github, calendar] = await Promise.all([
    getGithubStats(),
    getGithubContributions(),
  ]);
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.name,
    jobTitle: site.role,
    description: site.bio,
    url: siteOrigin.href,
    image: new URL(site.avatar.image, siteOrigin).href,
    sameAs: socialLinks
      .map(({ href }) => href)
      .filter((href) => /^https?:\/\//.test(href)),
  };
  return (
    <div className="v4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(person).replace(/</g, "\\u003c"),
        }}
      />
      <noscript>
        <style>{".v4-preloader{display:none!important}"}</style>
      </noscript>
      <a className="v4-skip" href="#main">
        Skip to content
      </a>
      <V4Shell />
      <main id="main" tabIndex={-1}>
        <Hero contributions={github.contributions} />
        <About />
        <Work />
        <Capabilities calendar={calendar} />
        <Contact />
      </main>
    </div>
  );
}
