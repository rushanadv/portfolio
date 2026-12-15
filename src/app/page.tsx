import { Manifesto } from "@/components/dom/Manifesto";
import { MotionMarquee } from "@/components/dom/PhaseTen";
import type { Metadata } from "next";
import { site, socialLinks } from "@/content/site";
import { siteOrigin } from "@/lib/siteUrl";
import { getGithubStats } from "@/lib/githubStats";
import {
  contributionUsername,
  getGithubContributions,
} from "@/lib/githubContributions";
import { findAvatarAssets } from "@/lib/findAvatarAssets";
import { About } from "@/components/dom/About";
import { Experience } from "@/components/dom/Experience";
import { Footer } from "@/components/dom/Footer";
import { Hero } from "@/components/dom/Hero";
import { SiteInterface } from "@/components/dom/SiteInterface";
import { Stack } from "@/components/dom/Stack";
import { DoNotPress } from "@/components/dom/DoNotPress";
import { Terminal } from "@/components/dom/Terminal";
import { features } from "@/lib/features";
import { WorkDeck } from "@/components/dom/WorkDeck";
import { Work } from "@/components/dom/Work";
import { SignalTerrain } from "@/components/dom/SignalTerrain";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Keep the rendered hero in step with the hourly GitHub contributions cache.
export const revalidate = 3600;

export default async function Home() {
  const [github, calendar] = await Promise.all([
    getGithubStats(),
    getGithubContributions(),
  ]);
  const stackChapter = calendar ? "05" : "04";
  const experienceChapter = calendar ? "06" : "05";
  const avatarAssets = findAvatarAssets();
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.name,
    jobTitle: site.role,
    description: site.bio,
    url: siteOrigin.href,
    ...(avatarAssets.some(({ kind }) => kind === "portrait")
      ? { image: new URL(site.avatar.image, siteOrigin).href }
      : {}),
    sameAs: socialLinks
      .map(({ href }) => href)
      .filter((href) => /^https?:\/\//.test(href)),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(person).replace(/</g, "\u003c"),
        }}
      />
      <noscript>
        <style>{".boot { display: none }"}</style>
      </noscript>
      <a className="skip-content" href="#main">
        Skip to content
      </a>
      <SiteInterface
        githubStatus={github.status}
        avatarAssets={avatarAssets}
        calendar={calendar}
      />
      <main id="main" className="content-layer" tabIndex={-1}>
        <Hero contributions={github.contributions} />
        <div className="scroll-tunnel" aria-hidden="true" />
        <About />
        <MotionMarquee />
        {features.workDeck ? <WorkDeck /> : <Work />}
        <Manifesto />
        {calendar && (
          <SignalTerrain calendar={calendar} username={contributionUsername} />
        )}
        {site.stackComingSoon && site.experience.length === 0 ? (
          <div className="coming-soon-band">
            <Stack chapter={stackChapter} />
            <Experience chapter={experienceChapter} />
          </div>
        ) : (
          <>
            <Stack chapter={stackChapter} />
            <Experience chapter={experienceChapter} />
          </>
        )}
        <Terminal chapter={calendar ? "07" : "06"} />
        <DoNotPress />
      </main>
      <Footer />
    </>
  );
}
