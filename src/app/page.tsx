import type { Metadata } from "next";
import { About } from "@/components/About";
import { Commits } from "@/components/Commits";
import { Contact } from "@/components/Contact";
import { Preloader } from "@/components/Preloader";
import { Hero } from "@/components/Hero";
import { Proof } from "@/components/Proof";
import { Robotics } from "@/components/Robotics";
import { Work } from "@/components/Work";
import { site } from "@/content/site";
import { getGithubContributions } from "@/lib/githubContributions";
import { siteOrigin } from "@/lib/siteUrl";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const calendar = await getGithubContributions();
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: site.name,
    jobTitle: site.role,
    description: site.statement,
    url: siteOrigin.href,
    image: new URL(site.portrait, siteOrigin).href,
    sameAs: [site.github, site.linkedin],
  };
  return (
    <main id="main" tabIndex={-1}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(person).replace(/</g, "\\u003c"),
        }}
      />
      <Preloader />
      <Hero />
      <About />
      <Work />
      {calendar && <Commits calendar={calendar} />}
      <Robotics />
      <Proof />
      <Contact />
    </main>
  );
}
