import Image from "next/image";
import Link from "next/link";
import { scenes, sceneIndex } from "@/content/scenes";
import { groups, site } from "@/content/site";
import { Roll } from "./Roll";

/** One full-screen act per project. The spacers carry the scroll; the acts share one pinned stage. */
export function Work() {
  return (
    <section id="work" className="work" aria-label="Selected work">
      <div className="work-steps" aria-hidden="true">
        {site.projects.map(({ slug }) => (
          <div key={slug} id={`work-${slug}`} data-scene={slug} />
        ))}
      </div>
      <div className="work-stage">
        <nav className="ticks" aria-label="Projects">
          {site.projects.map(({ slug, title }) => (
            <a
              key={slug}
              className="tick"
              href={`#work-${slug}`}
              data-act={slug}
            >
              <span>{title}</span>
            </a>
          ))}
        </nav>
        {site.projects.map((project, i) => {
          const scene = scenes[sceneIndex(project.slug)];
          const group = groups.find(({ projects }) =>
            projects.includes(project),
          )!;
          return (
            <article
              key={project.slug}
              className="act"
              data-act={project.slug}
              aria-labelledby={`title-${project.slug}`}
              style={
                {
                  "--own-ground": scene.ground,
                  "--own-ink": scene.ink,
                } as React.CSSProperties
              }
            >
              <p className="act-origin">
                <span className="tag" data-kind={project.origin.kind}>
                  {project.origin.kind}
                </span>
                <span>
                  {project.origin.label}
                  {project.origin.detail && `, ${project.origin.detail}`}
                </span>
                <a className="link act-group" href="#choose">
                  {group.title}, {group.projects.indexOf(project) + 1} of{" "}
                  {group.projects.length}
                </a>
              </p>
              <Link
                className="act-card"
                href={`/work/${project.slug}`}
                tabIndex={-1}
              >
                <Image
                  src={project.coverImage}
                  alt={project.coverAlt}
                  width={1000}
                  height={625}
                  sizes="(max-width: 767px) 90vw, 30vw"
                />
              </Link>
              <h2
                id={`title-${project.slug}`}
                className="act-title"
                data-long={project.title.length > 13 || undefined}
              >
                <span className="clip">
                  <span>{project.title}</span>
                </span>
              </h2>
              {i === 0 && (
                <p className="hold-hint" aria-hidden="true">
                  Press and hold the scales.
                </p>
              )}
              <div className="act-body">
                <p>{project.summary}</p>
                <div className="act-links">
                  <Link className="button" href={`/work/${project.slug}`}>
                    <Roll>Read the story</Roll>
                  </Link>
                  {project.links.live && (
                    <a className="link" href={project.links.live}>
                      Visit the site
                    </a>
                  )}
                  {project.download && (
                    <Link
                      className="link"
                      href={`/work/${project.slug}#download`}
                    >
                      Download it
                    </Link>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
