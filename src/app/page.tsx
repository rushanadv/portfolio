import { getGithubStats } from "@/lib/githubStats";
import { findAvatarAssets } from "@/lib/findAvatarAssets";
import { About } from "@/components/dom/About";
import { Experience } from "@/components/dom/Experience";
import { Hero } from "@/components/dom/Hero";
import { SiteInterface } from "@/components/dom/SiteInterface";
import { Stack } from "@/components/dom/Stack";
import { Terminal } from "@/components/dom/Terminal";
import { Work } from "@/components/dom/Work";

export const revalidate = 86400;

export default async function Home() {
  const github = await getGithubStats();
  const avatarAssets = findAvatarAssets();
  return (
    <>
      <noscript>
        <style>{".boot { display: none }"}</style>
      </noscript>
      <a className="skip-content" href="#main">
        Skip to content
      </a>
      <SiteInterface githubStatus={github.status} avatarAssets={avatarAssets} />
      <main id="main" className="content-layer" tabIndex={-1}>
        <Hero commits={github.commits} />
        <div className="scroll-tunnel" aria-hidden="true" />
        <About />
        <Work />
        <Stack />
        <Experience />
        <Terminal />
      </main>
    </>
  );
}
