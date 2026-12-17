import type { Metadata } from "next";
import { TrackRecordChapter } from "@/components/v4/chapters/TrackRecordChapter";
import { hackathonCount, site } from "@/content/site";
import { getGithubContributions } from "@/lib/githubContributions";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Track record",
  description: `${hackathonCount} hackathon builds, technical capability board, and GitHub activity for ${site.name}.`,
  alternates: { canonical: "/track-record" },
  openGraph: {
    title: `Track record · ${site.name}`,
    description: `${hackathonCount} hackathon builds and capability stack for ${site.name}.`,
    url: "/track-record",
  },
};

export default async function TrackRecordPage() {
  const calendar = await getGithubContributions();

  return (
    <main id="main" className="v4-page v4-chapter-page" tabIndex={-1}>
      <TrackRecordChapter calendar={calendar} />
    </main>
  );
}
