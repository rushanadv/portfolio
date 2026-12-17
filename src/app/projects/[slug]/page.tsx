import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getSpotlightFormationId } from "@/lib/dots/siteFormations";
import { RouteFormation } from "@/lib/dots/useFormation";
import { findProjectPreview } from "@/lib/findProjectPreview";
import { Line } from "@/components/v4/Reveal";
import { TransitionLink } from "@/components/v4/TransitionLink";
import { CaseCover } from "@/components/v4/work/CaseCover";
import { PageFooter } from "@/components/v4/work/PageFooter";
import { TypeCover } from "@/components/v4/work/TypeCover";
import { site } from "@/content/site";

type Props = { params: Promise<{ slug: string }> };

const ordered = [...site.projects].sort(
  (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
);
const pad = (n: number) => String(n).padStart(2, "0");

export function generateStaticParams() {
  return site.projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = site.projects.find((entry) => entry.slug === slug);
  if (!project) return {};
  const url = `/projects/${project.slug}`;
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
      images: project.coverImage
        ? [
            {
              url: project.coverImage,
              alt: project.coverAlt || project.title,
            },
          ]
        : undefined,
    },
  };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const index = ordered.findIndex((entry) => entry.slug === slug);
  if (index < 0) notFound();
  const project = ordered[index];
  const next = ordered[(index + 1) % ordered.length];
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

  const fallbackNote = !story.length
    ? `${project.origin?.detail ? `${origin} (${project.origin.detail})` : origin} build shipped in ${project.year} using ${project.stack.join(", ")}. Full case-study notes are forthcoming.`
    : null;

  const preview = findProjectPreview(project);
  const gallery = [
    ...(preview && preview !== project.coverImage
      ? [{ src: preview, alt: project.previewAlt ?? `${project.title} detail` }]
      : []),
    ...(caseStudy?.images ?? []),
  ];

  const facts = [
    ["Year", String(project.year)],
    ["Role", project.role],
    [
      "Made at",
      project.origin?.detail ? `${origin} · ${project.origin.detail}` : origin,
    ],
    ["Stack", project.stack.join(", ")],
  ];

  return (
    <main id="main" className="v4-page v4-case" tabIndex={-1}>
      <RouteFormation id={formationId} />
      <header className="v4-case-hero">
        <div className="v4-case-top" data-reveal>
          <TransitionLink
            className="v4-label v4-back"
            href="/projects"
            data-cursor="Back"
          >
            <Line>← All projects</Line>
          </TransitionLink>
          <p className="v4-label">
            <Line>
              Case {pad(index + 1)}/{pad(ordered.length)} — {origin}
            </Line>
          </p>
        </div>
        <div className="v4-case-head-grid">
          <div className="v4-case-head-copy">
            <h1 className="v4-case-title" data-reveal>
              <Line>{project.title}</Line>
            </h1>
            <div className="v4-case-intro" data-reveal>
              <p className="v4-case-summary">{project.summary}</p>
              <div className="v4-buttons">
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
          </div>
          <div
            className="v4-case-formation"
            data-dots={formationId}
            aria-hidden="true"
          />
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

      <CaseCover>
        {project.coverImage ? (
          <Image
            src={project.coverImage}
            alt={project.coverAlt ?? ""}
            fill
            priority
            sizes="100vw"
          />
        ) : (
          <TypeCover title={project.title} origin={origin} />
        )}
      </CaseCover>

      <section className="v4-case-story" aria-label="Case study">
        {story.length > 0 ? (
          story.map(([title, text], i) => (
            <article key={title} className="v4-case-block" data-reveal>
              <p className="v4-label">{pad(i + 1)}</p>
              <h2>
                <Line>{title}</Line>
              </h2>
              <p className="v4-case-text">{text}</p>
            </article>
          ))
        ) : (
          <article className="v4-case-block" data-reveal>
            <p className="v4-label">Notes</p>
            <h2>
              <Line>Build brief</Line>
            </h2>
            <p className="v4-case-text">{fallbackNote}</p>
          </article>
        )}
      </section>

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

      <TransitionLink
        className="v4-next"
        href={`/projects/${next.slug}`}
        data-cursor="Next"
      >
        <span className="v4-label">Next project</span>
        <span className="v4-next-title">{next.title}</span>
        {next.coverImage && (
          <span className="v4-next-cover" aria-hidden="true">
            <Image src={next.coverImage} alt="" fill sizes="36vw" />
          </span>
        )}
      </TransitionLink>
      <PageFooter />
    </main>
  );
}
