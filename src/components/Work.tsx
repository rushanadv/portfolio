import Image from "next/image";
import Link from "next/link";
import { scenes, sceneIndex } from "@/content/scenes";
import { groups, site } from "@/content/site";
import { LookInside } from "./LookInside";
import { Roll } from "./Roll";

/** As wide as its place, whatever its length. Two words may stand on two lines. */
export const fit = (title: string) =>
  ({
    "--long": Math.max(5, title.length),
    "--word": Math.max(5, ...title.split(" ").map((word) => word.length)),
  }) as React.CSSProperties;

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
              data-plan={scene.plan}
              aria-labelledby={`title-${project.slug}`}
              style={
                {
                  "--own-ground": scene.ground,
                  "--own-ink": scene.ink,
                } as React.CSSProperties
              }
            >
              <p className="act-origin">
                <span className="channel">
                  {String(i + 1).padStart(2, "0")}
                  <span aria-hidden="true"> / {site.projects.length}</span>
                </span>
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
                data-melt={project.slug}
                style={fit(project.title)}
              >
                <span className="clip">
                  <span>{project.title}</span>
                </span>
              </h2>
              <LookInside title={project.title} />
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
