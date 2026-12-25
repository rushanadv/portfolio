"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { groups, site } from "@/content/site";
import { pinScene } from "@/lib/stage";

/**
 * The chosen project owns the page: its colour, its object and what it is.
 * A pointer or the keyboard chooses it; on a phone, whatever is in the middle.
 */
export function WorkIndex() {
  const list = useRef<HTMLElement>(null);
  const [active, setActive] = useState(site.projects[0].slug);

  const choose = (slug: string) => {
    setActive(slug);
    pinScene(slug);
  };

  useEffect(() => {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    const middle = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries)
          if (isIntersecting) choose((target as HTMLElement).dataset.slug!);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const item of list.current!.querySelectorAll("li"))
      middle.observe(item);
    return () => middle.disconnect();
  }, []);

  return (
    <main
      ref={list}
      id="main"
      tabIndex={-1}
      className="index"
      data-pin={site.projects[0].slug}
      data-flow="tall"
      data-reading="tall"
    >
      <h1 className="visually-hidden">All work</h1>
      {groups.map(({ title, projects }) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {projects.map(({ slug, title, origin, summary, coverImage }) => (
              <li
                key={slug}
                data-slug={slug}
                data-active={slug === active || undefined}
                onPointerEnter={(event) =>
                  event.pointerType === "mouse" && choose(slug)
                }
                onFocus={() => choose(slug)}
              >
                <Link href={`/work/${slug}`} className="index-title">
                  {title}
                </Link>
                <div className="index-more">
                  <p>
                    <strong>{origin.label}</strong>
                    {summary}
                  </p>
                  <Image
                    src={coverImage}
                    alt=""
                    width={800}
                    height={500}
                    sizes="(max-width: 767px) 92vw, 18vw"
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
