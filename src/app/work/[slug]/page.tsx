import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { site } from "@/content/site";
import { themes } from "@/lib/themes";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return site.projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = site.projects.find((entry) => entry.slug === slug);
  return project ? { title: project.title, description: project.summary } : {};
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = site.projects.find((entry) => entry.slug === slug);
  if (!project) notFound();
  const theme = themes[project.accentTheme];

  return (
    <main
      className="project-page"
      style={
        {
          "--phosphor": theme.phosphor,
          "--phosphor-glow": theme.glow,
        } as React.CSSProperties
      }
    >
      <Link className="read-link" href="/#work">
        <span aria-hidden="true">↖</span> All work
      </Link>
      <article>
        <p className="identity">
          {project.year} / {project.role}
        </p>
        <h1>{project.title}</h1>
        <p className="section-lead">{project.summary}</p>
        {project.coverImage && (
          <Image
            src={project.coverImage}
            width={1200}
            height={750}
            alt=""
            className="project-cover"
          />
        )}
        <ul className="project-stack">
          {project.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className="socials">
          {project.links.live && (
            <a href={project.links.live}>Live project ↗</a>
          )}
          {project.links.source && (
            <a href={project.links.source}>Source code ↗</a>
          )}
        </div>
      </article>
    </main>
  );
}
