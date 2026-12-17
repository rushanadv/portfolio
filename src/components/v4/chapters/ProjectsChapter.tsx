"use client";

import Link from "next/link";
import { site } from "@/content/site";
import { ChapterCard } from "../ChapterCard";
import { ChapterTransition } from "../ChapterTransition";
import { ProjectsSpotlight, dispatchSpotlightExit } from "../ProjectsSpotlight";
import { Line } from "../Reveal";
import { WorkList } from "../WorkList";

export function ProjectsChapter() {
  const featured = site.projects.filter((project) => project.featured);
  const rest = site.projects.filter((project) => !project.featured);

  return (
    <section
      id="projects"
      className="v4-section v4-work"
      data-section="projects"
      aria-labelledby="projects-title"
      tabIndex={-1}
    >
      <ChapterTransition id="projects">
        <ChapterCard
          num="02"
          name="Projects"

          chapterId="projects"
          titleId="projects-title"
          meta={`${String(site.projects.length).padStart(2, "0")} shipped`}
        />
      </ChapterTransition>

      <ProjectsSpotlight
        projects={featured.map((project) => ({
          slug: project.slug,
          title: project.title,
          year: project.year,
          role: project.role,
          origin: project.origin?.label ?? "Project",
          detail: project.origin?.detail ?? "",
          summary: project.summary,
          stack: project.stack,
          cover: project.coverImage ?? null,
          liveUrl: project.links.live,
          sourceUrl: project.links.source,
        }))}
      />

      {rest.length > 0 && (
        <div className="v4-more v4-reel-more">
          <h3 className="v4-label" data-reveal>
            <Line>More builds</Line>
          </h3>
          <div
            className="v4-formation v4-reel-work-mark"
            data-dots="project-index"
            aria-hidden="true"
          >
            <span className="v4-formation-fallback">Work</span>
          </div>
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

      <Link
        className="v4-link-big"
        href="/work"
        data-cursor="Open"
        onClick={(event) => dispatchSpotlightExit(event.clientX, event.clientY)}
      >
        See all projects <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
