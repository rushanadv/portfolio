"use client";

import Image from "next/image";
import Link from "next/link";
import { site } from "@/content/site";
import { playTick } from "@/lib/v4/sound";
import { ChapterCard } from "../ChapterCard";
import { ChapterTransition } from "../ChapterTransition";
import { ProjectsSpotlight, dispatchSpotlightExit } from "../ProjectsSpotlight";
import { Line } from "../Reveal";

export function ProjectsChapter() {
  const featured = site.projects.filter((project) => project.featured);
  const rest = site.projects.filter((project) => !project.featured);
  const lead = featured[0];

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
          emphasis="selected"
          chapterId="projects"
          titleId="projects-title"
          meta={`${String(site.projects.length).padStart(2, "0")} shipped`}
        />
        {lead && (
          <div className="v4-projects-lead">
            <div className="v4-projects-lead-card">
              {lead.coverImage && (
                <Link
                  href={`/work/${lead.slug}`}
                  className="v4-projects-lead-thumb"
                  data-cursor="Open"
                  onClick={(event) =>
                    dispatchSpotlightExit(event.clientX, event.clientY)
                  }
                >
                  <Image
                    src={lead.coverImage}
                    alt={lead.coverAlt ?? `${lead.title} preview`}
                    fill
                    sizes="(max-width: 767px) 88vw, 280px"
                  />
                </Link>
              )}
              <div className="v4-projects-lead-info">
                <p className="v4-label">
                  01 / {String(featured.length).padStart(2, "0")} ·{" "}
                  {lead.origin?.label ?? "Project"} · {lead.year}
                </p>
                <h3>{lead.title}</h3>
                <p>{lead.summary}</p>
                <div className="v4-projects-lead-links">
                  <Link
                    href={`/work/${lead.slug}`}
                    className="v4-card-cta"
                    data-cursor="Open"
                    onClick={(event) =>
                      dispatchSpotlightExit(event.clientX, event.clientY)
                    }
                  >
                    Case study <span aria-hidden="true">→</span>
                  </Link>
                  {lead.links.live && (
                    <a
                      href={lead.links.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="v4-spotlight-ext"
                      data-cursor="Open"
                    >
                      Live site <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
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
        <div className="v4-more">
          <h3 className="v4-label" data-reveal>
            <Line>More builds</Line>
          </h3>
          <ul className="v4-typo-grid" data-reveal>
            {rest.map((project, i) => (
              <li key={project.slug}>
                <article className="v4-typo-card">
                  <div className="v4-typo-head">
                    <span className="v4-hotspot-idx">
                      {String(featured.length + i + 1).padStart(2, "0")}
                    </span>
                    <span className="v4-label">
                      {project.origin?.label ?? "Project"} · {project.year}
                    </span>
                  </div>
                  <div className="v4-typo-title-row">
                    <h4>{project.title}</h4>
                    <span className="v4-typo-role">{project.role}</span>
                  </div>
                  <p className="v4-typo-summary">{project.summary}</p>
                  <ul
                    className="v4-chips"
                    aria-label={`${project.title} stack`}
                  >
                    {project.stack.slice(0, 4).map((tech) => (
                      <li key={tech}>{tech}</li>
                    ))}
                  </ul>
                  <div className="v4-typo-links">
                    <Link
                      href={`/work/${project.slug}`}
                      className="v4-card-cta"
                      data-cursor="Open"
                      onPointerEnter={playTick}
                      onClick={(event) =>
                        dispatchSpotlightExit(event.clientX, event.clientY)
                      }
                    >
                      Case study <span aria-hidden="true">→</span>
                    </Link>
                    {project.links.live && (
                      <a
                        href={project.links.live}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="v4-spotlight-ext"
                        data-cursor="Open"
                      >
                        Live <span aria-hidden="true">↗</span>
                      </a>
                    )}
                    {project.links.source && (
                      <a
                        href={project.links.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="v4-spotlight-ext"
                        data-cursor="Open"
                      >
                        Source <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ul>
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
