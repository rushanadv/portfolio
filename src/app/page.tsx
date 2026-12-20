import { Manifesto } from "@/components/sections/interludes/Manifesto";
import { MotionMarquee } from "@/components/sections/interludes/Interludes";
import type { Metadata } from "next";
import { site, socialLinks } from "@/content/site";
import { siteOrigin } from "@/lib/siteUrl";
import { getGithubStats } from "@/lib/githubStats";
import {
  contributionUsername,
  getGithubContributions,
} from "@/lib/githubContributions";
import { findAvatarAssets } from "@/lib/findAvatarAssets";
import { About } from "@/components/sections/about/About";
import { Experience } from "@/components/sections/soon/Experience";
import { Footer } from "@/components/sections/contact/Footer";
import { Hero } from "@/components/sections/hero/Hero";
import { SiteInterface } from "@/components/shell/SiteInterface";
import { Stack } from "@/components/sections/soon/Stack";
import { DoNotPress } from "@/components/sections/contact/DoNotPress";
import { Terminal } from "@/components/sections/contact/Terminal";
import { features } from "@/lib/features";
import { WorkDeck } from "@/components/sections/work/WorkDeck";
import { Work } from "@/components/sections/work/Work";
import { SignalTerrain } from "@/components/sections/terrain/SignalTerrain";

import { OpenSource } from "@/components/sections/open-source/OpenSource";
import { Robotics } from "@/components/sections/robotics/Robotics";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Keep the rendered hero in step with the hourly GitHub contributions cache.
export const revalidate = 3600;

export default async function Home() {
  const [github, calendar] = await Promise.all([
    getGithubStats(),
    getGithubContributions(),
  ]);
  const firstNewChapter = calendar ? 5 : 4;
  const chapter = (offset: number) =>
    String(firstNewChapter + offset).padStart(2, "0");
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
        <OpenSource chapter={chapter(0)} />
        <Robotics chapter={chapter(1)} />
        {site.stackComingSoon && site.experience.length === 0 ? (
          <div className="coming-soon-band">
            <Stack chapter={chapter(2)} />
            <Experience chapter={chapter(3)} />
          </div>
        ) : (
          <>
            <Stack chapter={chapter(2)} />
            <Experience chapter={chapter(3)} />
          </>
        )}
        <Terminal chapter={chapter(4)} />
        <DoNotPress />
      </main>
      <Footer />
    </>
  );
}
