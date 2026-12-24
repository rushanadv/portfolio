"use client";

import Image from "next/image";
import Link from "next/link";
import { groups, site } from "@/content/site";
import { pinScene } from "@/lib/stage";

/** Pointing at a title turns the characters into that project. */
export function WorkIndex() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="index"
      data-pin={site.projects[0].slug}
      data-flow="tall"
      data-reading="tall"
    >
      <h1>All work</h1>
      {groups.map(({ title, projects }) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {projects.map((project) => (
              <li key={project.slug}>
                <Link
                  href={`/work/${project.slug}`}
                  onPointerEnter={(event) =>
                    event.pointerType === "mouse" && pinScene(project.slug)
                  }
                  onFocus={() => pinScene(project.slug)}
                >
                  <Image
                    src={project.coverImage}
                    alt=""
                    width={400}
                    height={250}
                    sizes="40vw"
                  />
                  <span className="index-title">{project.title}</span>
                  <span className="index-origin">{project.origin.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
