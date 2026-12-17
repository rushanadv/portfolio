import type { Metadata } from "next";
import { site, socialLinks } from "@/content/site";
import { siteOrigin } from "@/lib/siteUrl";
import { getGithubContributions } from "@/lib/githubContributions";
import { getGithubStats } from "@/lib/githubStats";
import { V4Shell } from "@/components/v4/V4Shell";
import { MeChapter } from "@/components/v4/chapters/MeChapter";
import { ProjectsChapter } from "@/components/v4/chapters/ProjectsChapter";
import { CertificatesChapter } from "@/components/v4/chapters/CertificatesChapter";
import { RoboticsChapter } from "@/components/v4/chapters/RoboticsChapter";
import { OpenSourceChapter } from "@/components/v4/chapters/OpenSourceChapter";
import { TrackRecordChapter } from "@/components/v4/chapters/TrackRecordChapter";
import { ContactChapter } from "@/components/v4/chapters/ContactChapter";
import "@/styles/v4/v4.css";
import "@/styles/v4/reel.css";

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
    <div className="v4 v4-reel">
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
        <MeChapter contributions={github.contributions} />
        <ProjectsChapter />
        <CertificatesChapter />
        <RoboticsChapter />
        <OpenSourceChapter />
        <TrackRecordChapter calendar={calendar} />
        <ContactChapter />
      </main>
    </div>
  );
}
