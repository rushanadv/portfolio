import { getGithubBootStatus } from "@/lib/githubStats";
import { About } from "@/components/dom/About";
import { Experience } from "@/components/dom/Experience";
import { Hero } from "@/components/dom/Hero";
import { SiteInterface } from "@/components/dom/SiteInterface";
import { Stack } from "@/components/dom/Stack";
import { Terminal } from "@/components/dom/Terminal";
import { Work } from "@/components/dom/Work";

export const revalidate = 86400;

export default async function Home() {
  const githubStatus = await getGithubBootStatus();
  return (
    <>
      <noscript>
        <style>{".boot { display: none }"}</style>
      </noscript>
      <a className="skip-content" href="#main">
        Skip to content
      </a>
      <SiteInterface githubStatus={githubStatus} />
      <main id="main" className="content-layer" tabIndex={-1}>
        <Hero />
        <About />
        <Work />
        <Stack />
        <Experience />
        <Terminal />
      </main>
    </>
  );
}
