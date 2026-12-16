import Link from "next/link";
import { site } from "@/content/site";
import { Line } from "./Reveal";
import { FeaturedWork } from "./FeaturedWork";
import { WorkList } from "./WorkList";

export function Work() {
  const featured = site.projects.filter((project) => project.featured);
  const rest = site.projects.filter((project) => !project.featured);
  return (
    <section
      id="work"
      className="v4-section v4-work"
      data-section="work"
      aria-labelledby="work-title"
      tabIndex={-1}
    >
      <p className="v4-label v4-section-label" data-reveal>
        <Line>02 — Selected work</Line>
      </p>
      <h2 id="work-title" className="v4-display" data-reveal>
        <Line>
          Work
          <sup>({String(site.projects.length).padStart(2, "0")})</sup>
        </Line>
      </h2>
      <div className="v4-featured">
        <div
          className="v4-featured-stage"
          data-stage="work"
          aria-hidden="true"
        />
        <FeaturedWork
          projects={featured.map((project) => ({
            slug: project.slug,
            title: project.title,
            year: project.year,
            origin: project.origin?.label ?? "Project",
            detail: project.origin?.detail ?? "",
            summary: project.summary,
            stack: project.stack,
            cover: project.coverImage ?? null,
            coverAlt: project.coverAlt ?? "",
            preview: project.previewImage ?? null,
          }))}
        />
      </div>
      {rest.length > 0 && (
        <div className="v4-more">
          <h3 className="v4-label" data-reveal>
            <Line>More builds</Line>
          </h3>
          <WorkList
            start={featured.length}
            projects={rest.map((project) => ({
              slug: project.slug,
              title: project.title,
              year: project.year,
              origin: project.origin?.label ?? "Project",
              summary: project.summary,
              cover: project.coverImage ?? null,
            }))}
          />
        </div>
      )}
      <Link className="v4-link-big" href="/work" data-cursor="Open">
        Full archive <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
