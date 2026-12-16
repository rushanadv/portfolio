import type { Metadata } from "next";
import { site } from "@/content/site";
import { V4Page } from "@/components/v4/V4Page";
import { Line } from "@/components/v4/Reveal";
import { Archive } from "@/components/v4/work/Archive";
import { PageFooter } from "@/components/v4/work/PageFooter";
import "@/styles/v4/v4.css";

const description = `Everything ${site.name} has built: startups, hackathon builds and personal projects.`;

export const metadata: Metadata = {
  title: "Work",
  description,
  alternates: { canonical: "/work" },
  openGraph: {
    title: `Work | ${site.name}`,
    description,
    url: "/work",
    images: ["/opengraph-image"],
  },
};

export default function WorkPage() {
  const projects = [...site.projects].sort(
    (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
  );
  return (
    <div className="v4" id="top">
      <a className="v4-skip" href="#main">
        Skip to content
      </a>
      <V4Page />
      <main id="main" className="v4-page v4-archive" tabIndex={-1}>
        <p className="v4-label v4-section-label" data-reveal>
          <Line>Index — every build</Line>
        </p>
        <h1 className="v4-display" data-reveal>
          <Line>
            Archive
            <sup>({String(projects.length).padStart(2, "0")})</sup>
          </Line>
        </h1>
        <p className="v4-archive-intro" data-reveal>
          Startups, hackathon builds and things made for the love of it. Filter
          by where they were made.
        </p>
        <Archive
          projects={projects.map((project) => ({
            slug: project.slug,
            title: project.title,
            year: project.year,
            origin: project.origin?.label ?? "Project",
            kind: project.origin?.kind ?? "other",
            summary: project.summary,
            cover: project.coverImage ?? null,
            coverAlt: project.coverAlt ?? "",
          }))}
        />
        <PageFooter />
      </main>
    </div>
  );
}
