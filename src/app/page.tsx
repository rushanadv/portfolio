import type { Metadata } from "next";
import { About } from "@/components/About";
import { Choose } from "@/components/Choose";
import { Commits } from "@/components/Commits";
import { Contact } from "@/components/Contact";
import { Preloader } from "@/components/Preloader";
import { Hero } from "@/components/Hero";
import { Proof } from "@/components/Proof";
import { Robotics } from "@/components/Robotics";
import { StructuredData } from "@/components/StructuredData";
import { Work } from "@/components/Work";
import { getGithubContributions } from "@/lib/githubContributions";
import { homeData } from "@/lib/structuredData";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const calendar = await getGithubContributions();
  return (
    <main id="main" tabIndex={-1}>
      <StructuredData data={homeData} />
      <Preloader />
      <Hero />
      <About />
      <Choose />
      <Work />
      {calendar && <Commits calendar={calendar} />}
      <Robotics />
      <Proof />
      <Contact />
    </main>
  );
}
