import type { Metadata } from "next";
import Image from "next/image";
import { ChannelBackLink } from "@/components/ui/ChannelBackLink";
import { GlyphHeading } from "@/components/ui/GlyphHeading";
import { RevealTitle } from "@/components/ui/RevealTitle";
import { notFound } from "next/navigation";
import { CaseChoreography } from "@/components/sections/work/CaseChoreography";
import { DecryptText } from "@/components/ui/DecryptText";
import { OriginStamp } from "@/components/sections/work/OriginStamp";
import { site } from "@/content/site";
import { findProjectPreview } from "@/lib/findProjectPreview";
import { projectCover } from "@/lib/projectMedia";
import { themes } from "@/lib/themes";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return site.projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = site.projects.find((entry) => entry.slug === slug);
  if (!project) return {};
  const url = `/work/${project.slug}`;
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "SIGNAL",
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

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = site.projects.find((entry) => entry.slug === slug);
  if (!project) notFound();
  const theme = themes[project.accentTheme];
  const caseStudy = project.caseStudy;
  const preview = findProjectPreview(project);
  const sections = [
    ["Problem", caseStudy?.problem || project.summary],
    [
      "Process",
      caseStudy?.process ||
        "[Describe how you approached the work and the decisions you made.]",
    ],
    [
      "Result",
      caseStudy?.result || "[Describe what shipped and what changed.]",
    ],
  ];

  return (
    <main
      className="case-page"
      style={
        {
          "--phosphor": theme.phosphor,
          "--phosphor-glow": theme.glow,
        } as React.CSSProperties
      }
    >
      <CaseChoreography slug={slug} />
      <article>
        <header className="case-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="case-cover-image"
            src={projectCover(project)}
            alt={project.coverAlt || ""}
            width={1000}
            height={680}
            fetchPriority="high"
          />
          <ChannelBackLink />
          {project.coverImage && (
            <OriginStamp origin={project.origin} placement="cover" />
          )}
          <div className="case-identity">
            <p className="identity">
              {project.year} / {project.role}
            </p>
            {project.origin && (
              <p className="case-origin-label">
                {project.origin.label}
                {project.origin.detail && ` · ${project.origin.detail}`}
              </p>
            )}
            <GlyphHeading as="h1" text={project.title} />
            <ul className="project-stack" aria-label="Project stack">
              {project.stack.map((item) => (
                <li key={item}>[ {item} ]</li>
              ))}
            </ul>
          </div>
        </header>
        <div className="case-body">
          {sections.map(([title, text]) => (
            <section key={title} className="case-section" aria-label={title}>
              <RevealTitle>{title}</RevealTitle>
              <DecryptText text={text} />
            </section>
          ))}
          {preview && (
            <section className="case-section" aria-labelledby="case-inside">
              <h2 id="case-inside">Inside</h2>
              <figure>
                <Image
                  className="case-preview"
                  src={preview}
                  alt={project.previewAlt ?? ""}
                  sizes="(max-width: 1140px) 100vw, 1140px"
                  width={1600}
                  height={900}
                />
                {project.previewAlt && (
                  <figcaption className="case-preview-caption">
                    {project.previewAlt}
                  </figcaption>
                )}
              </figure>
            </section>
          )}
          {caseStudy?.images?.map(({ src, alt }) => (
            <Image
              className="case-image"
              key={src}
              src={src}
              alt={alt}
              sizes="(max-width: 768px) 100vw, 1050px"
              loading="lazy"
              width={1200}
              height={800}
            />
          ))}
          {(project.links.live || project.links.source) && (
            <div className="socials">
              {project.links.live && (
                <a href={project.links.live}>Live project ↗</a>
              )}
              {project.links.source && (
                <a href={project.links.source}>Source code ↗</a>
              )}
            </div>
          )}
        </div>
      </article>
    </main>
  );
}
