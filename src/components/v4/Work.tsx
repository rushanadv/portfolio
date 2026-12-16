import Link from "next/link";
import { site } from "@/content/site";
import { Line } from "./Reveal";
import { WorkList } from "./WorkList";

export function Work() {
  const projects = [...site.projects].sort(
    (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
  );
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
          Work<sup>({String(projects.length).padStart(2, "0")})</sup>
        </Line>
      </h2>
      <WorkList
        projects={projects.map((project) => ({
          slug: project.slug,
          title: project.title,
          year: project.year,
          origin: project.origin?.label ?? "Project",
          summary: project.summary,
          cover: project.coverImage ?? null,
        }))}
      />
      <Link className="v4-link-big" href="/work" data-cursor="Open">
        Full archive <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
