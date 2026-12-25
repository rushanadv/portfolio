import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Roll } from "@/components/Roll";
import { StructuredData } from "@/components/StructuredData";
import { scenes, sceneIndex } from "@/content/scenes";
import { site } from "@/content/site";
import { projectData } from "@/lib/structuredData";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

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
      siteName: site.name,
      url,
      title: project.title,
      description: project.summary,
      images: [
        {
          url: project.socialImage ?? project.coverImage,
          alt: project.coverAlt,
        },
      ],
    },
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const index = site.projects.findIndex((entry) => entry.slug === slug);
  if (index < 0) notFound();
  const project = site.projects[index];
  const next = site.projects[(index + 1) % site.projects.length];
  const scene = scenes[sceneIndex(slug)];
  const { caseStudy, credit, download, links, shots } = project;

  return (
    <main
      id="main"
      tabIndex={-1}
      className="case"
      data-pin={slug}
      key={slug}
      style={
        {
          "--own-ground": scene.ground,
          "--own-ink": scene.ink,
        } as React.CSSProperties
      }
    >
      <StructuredData data={projectData(project)} />
      <header className="case-head">
        <Link className="link case-back" href={`/#work-${slug}`}>
          Back to the tour
        </Link>
        <h1
          className="act-title"
          data-long={project.title.length > 13 || undefined}
        >
          <span className="clip">
            <span>{project.title}</span>
          </span>
        </h1>
        <dl className="case-facts">
          <div>
            <dt>Made for</dt>
            <dd>
              {project.origin.kind}. {project.origin.label}
              {project.origin.detail && `, ${project.origin.detail}`}
            </dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{project.role}</dd>
          </div>
          <div>
            <dt>Built with</dt>
            <dd>{project.stack.join(", ")}</dd>
          </div>
        </dl>
      </header>
      <div className="case-body" data-flow="" data-reading="">
        <p className="case-summary">{project.summary}</p>
        <Image
          src={project.coverImage}
          alt={project.coverAlt}
          width={1600}
          height={1000}
          sizes="(max-width: 767px) 92vw, 88vw"
        />
        {download && (
          <section id="download" className="case-download">
            <h2>Get the tool</h2>
            <div>
              <div className="act-links">
                {download.files.map(({ label, href }) => (
                  <a key={href} className="button" href={href}>
                    <Roll>{label}</Roll>
                  </a>
                ))}
              </div>
              <p>{download.note}</p>
              <code>{download.command}</code>
            </div>
          </section>
        )}
        {caseStudy && (
          <div className="case-story">
            <section>
              <h2>The problem</h2>
              <p>{caseStudy.problem}</p>
            </section>
            <section>
              <h2>What we made</h2>
              <p>{caseStudy.process}</p>
            </section>
            <section>
              <h2>Where it stands</h2>
              <p>{caseStudy.result}</p>
            </section>
          </div>
        )}
        {shots && (
          <div className="case-shots">
            {shots.map(({ src, alt, height = 1000 }) => (
              <Image
                key={src}
                src={src}
                alt={alt}
                width={1600}
                height={height}
                sizes="(max-width: 767px) 92vw, 88vw"
              />
            ))}
            {credit && (
              <a className="link case-credit" href={credit.href}>
                {credit.text}
              </a>
            )}
          </div>
        )}
        <div className="act-links">
          {links.live && (
            <a className="button" href={links.live}>
              <Roll>Open the live project</Roll>
            </a>
          )}
          {links.source && (
            <a className={links.live ? "link" : "button"} href={links.source}>
              Read the source
            </a>
          )}
        </div>
      </div>
      <Link className="case-next" href={`/work/${next.slug}`}>
        <span>Next project</span>
        <strong data-long={next.title.length > 13 || undefined}>
          <Roll>{next.title}</Roll>
        </strong>
      </Link>
    </main>
  );
}
