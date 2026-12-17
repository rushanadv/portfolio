import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { site } from "@/content/site";
import { getSpotlightFormationId } from "@/lib/dots/siteFormations";
import { RouteFormation } from "@/lib/dots/useFormation";
import { findProjectPreview } from "@/lib/findProjectPreview";
import { getProjectMedia, showcaseProjects } from "@/lib/v4/projectMedia";
import { Line } from "@/components/v4/Reveal";
import { TransitionLink } from "@/components/v4/TransitionLink";
import { CaseCover } from "@/components/v4/work/CaseCover";
import { PageFooter } from "@/components/v4/work/PageFooter";
import { StripSlugSync } from "@/components/v4/work/ProjectDetailRuntime";

type Props = { params: Promise<{ slug: string }> };

const pad = (n: number) => String(n).padStart(2, "0");

export function generateStaticParams() {
  return site.projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = site.projects.find((entry) => entry.slug === slug);
  if (!project) return {};
  const url = `/projects/${project.slug}`;
  const media = getProjectMedia(project);
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: site.name,
      url,
      title: project.title,
      description: project.summary,
      images: media ? [{ url: media.src, alt: media.alt }] : undefined,
    },
  };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const index = showcaseProjects.findIndex((entry) => entry.slug === slug);
  if (index < 0) notFound();
  const project = showcaseProjects[index];
  const next = showcaseProjects[(index + 1) % showcaseProjects.length];
  const nextMedia = getProjectMedia(next);
  const origin = project.origin?.label ?? "Project";
  const caseStudy = project.caseStudy;
  const formationId = getSpotlightFormationId(project.slug, "auto");

  const story: [string, string][] = [];
  for (const [title, text] of [
    ["Problem", caseStudy?.problem],
    ["Process", caseStudy?.process],
    ["Result", caseStudy?.result],
  ] as const)
    if (text) story.push([title, text]);

  const media = getProjectMedia(project);
  const preview = findProjectPreview(project);
  const candidates = [
    ...(project.coverImage
      ? [
          {
            src: project.coverImage,
            alt: project.coverAlt ?? `${project.title} screenshot`,
          },
        ]
      : []),
    ...(preview
      ? [
          {
            src: preview,
            alt: project.previewAlt ?? `${project.title} preview`,
          },
        ]
      : []),
    ...(caseStudy?.images ?? []),
  ];
  const seenImages = new Set([media?.src]);
  const gallery = candidates.filter(({ src }) => {
    if (seenImages.has(src)) return false;
    seenImages.add(src);
    return true;
  });

  const facts = [
    ["Year", String(project.year)],
    ["Role", project.role],
    [
      "Made at",
      project.origin?.detail ? `${origin} · ${project.origin.detail}` : origin,
    ],
  ];

  return (
    <main id="main" className="v4-page v4-case" tabIndex={-1}>
      <RouteFormation id={formationId} />
      <StripSlugSync slug={project.slug} />

      <div className="v4-case-banner">
        <CaseCover
          key={project.slug}
          project={project}
          index={index}
          total={showcaseProjects.length}
        />
        <div className="v4-case-banner-bar">
          <TransitionLink
            className="v4-pill v4-case-back-pill"
            href="/projects"
            data-cursor="Back"
          >
            ← All projects
          </TransitionLink>
          <p className="v4-label v4-case-counter-pill">
            Case {pad(index + 1)}/{pad(showcaseProjects.length)} — {origin}
          </p>
        </div>
      </div>

      <header className="v4-case-hero">
        <div className="v4-case-head-grid">
          <div className="v4-case-head-copy">
            <h1 className="v4-case-title" data-reveal>
              <Line>{project.title}</Line>
            </h1>
            <p className="v4-case-summary" data-reveal>
              {project.summary}
            </p>
            <ul
              className="v4-chips v4-case-stack"
              aria-label="Technologies"
              data-reveal
            >
              {project.stack.map((tech) => (
                <li key={tech}>{tech}</li>
              ))}
            </ul>
            <div className="v4-buttons" data-reveal>
              {project.links.live && (
                <a
                  className="v4-pill v4-pill--solid"
                  href={project.links.live}
                  target="_blank"
                  rel="noreferrer"
                  data-cursor="Visit"
                >
                  Live site <span aria-hidden="true">↗</span>
                </a>
              )}
              {project.links.source && (
                <a
                  className="v4-pill"
                  href={project.links.source}
                  target="_blank"
                  rel="noreferrer"
                  data-cursor="Code"
                >
                  Source <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          </div>

          <div className="v4-case-formation-bay">
            <div
              className="v4-case-formation"
              data-dots={formationId}
              aria-hidden="true"
            />
          </div>
        </div>

        <dl className="v4-case-facts" data-reveal>
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt className="v4-label">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      {story.length > 0 && (
        <section className="v4-case-story" aria-label="Case study">
          {story.map(([title, text], i) => (
            <article key={title} className="v4-case-block" data-reveal>
              <p className="v4-label">{pad(i + 1)}</p>
              <h2>
                <Line>{title}</Line>
              </h2>
              <p className="v4-case-text">{text}</p>
            </article>
          ))}
        </section>
      )}

      {gallery.length > 0 && (
        <section className="v4-case-gallery" aria-label="Gallery">
          {gallery.map(({ src, alt }) => (
            <figure key={src} data-reveal>
              <span className="v4-case-shot">
                <Image
                  src={src}
                  alt={alt}
                  fill
                  sizes="(max-width: 900px) 100vw, 60vw"
                />
              </span>
              <figcaption className="v4-label">{alt}</figcaption>
            </figure>
          ))}
        </section>
      )}

      <nav className="v4-case-footer-nav" aria-label="Project navigation">
        <TransitionLink className="v4-pill" href="/projects" data-cursor="Back">
          ← All projects
        </TransitionLink>

        <TransitionLink
          className="v4-next"
          href={`/projects/${next.slug}`}
          data-cursor="Next"
        >
          <span className="v4-label">Next project →</span>
          <span className="v4-next-title">{next.title}</span>
          {nextMedia && (
            <span className="v4-next-cover" aria-hidden="true">
              <Image src={nextMedia.src} alt="" fill sizes="36vw" />
            </span>
          )}
        </TransitionLink>
      </nav>

      <PageFooter />
    </main>
  );
}
