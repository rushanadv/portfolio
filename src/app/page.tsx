import type { Metadata } from "next";
import { MeChapter } from "@/components/v4/chapters/MeChapter";
import { site } from "@/content/site";
import { getGithubStats } from "@/lib/githubStats";
import { siteOrigin } from "@/lib/siteUrl";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: { absolute: `${site.name} — ${site.role}` },
  description: site.bio,
  alternates: { canonical: "/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  jobTitle: site.role,
  url: siteOrigin,
  email: `mailto:${site.email}`,
  sameAs: Object.values(site.socials).filter(Boolean),
};

export default async function HomePage() {
  const stats = await getGithubStats();
  const contributions = stats?.contributions ?? null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
        <MeChapter contributions={contributions} />
      </main>
    </>
  );
}
