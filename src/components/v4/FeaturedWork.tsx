"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { dots } from "@/lib/dots/api";
import { playTick } from "@/lib/v4/sound";
import { v4Signal } from "@/lib/v4/store";

export type FeaturedCard = {
  slug: string;
  title: string;
  year: number;
  origin: string;
  detail: string;
  summary: string;
  stack: string[];
  cover: string | null;
};

const pad = (n: number) => String(n).padStart(2, "0");

export function FeaturedWork({ projects }: { projects: FeaturedCard[] }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const cards = Array.from(root.children);
    const active = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting)
            v4Signal.workCard = cards.indexOf(entry.target);
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    cards.forEach((card) => active.observe(card));
    return () => active.disconnect();
  }, []);

  function pulse(slug: string) {
    const { from, to, t } = dots.getState();
    const active = t < 0.5 ? from : to;
    if (active === `project:${slug}` || active === `project-image:${slug}`) {
      dots.pulse();
    }
  }

  return (
    <ol className="v4-cards" ref={list}>
      {projects.map((project, i) => (
        <li
          key={project.slug}
          className="v4-card v4-formation-spread"
          data-slug={project.slug}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") pulse(project.slug);
          }}
          onFocus={() => pulse(project.slug)}
        >
          <div
            className="v4-formation v4-card-dots"
            data-dots={`project:${project.slug}`}
            aria-hidden="true"
          >
            <div className="v4-formation-fallback v4-card-fallback">
              {project.cover ? (
                <Image
                  src={project.cover}
                  alt=""
                  fill
                  sizes="(max-width: 767px) 90vw, 55vw"
                />
              ) : (
                project.title
              )}
            </div>
          </div>
          <div className="v4-card-info" data-reveal>
            <p className="v4-label v4-card-origin">
              {pad(i + 1)}/{pad(projects.length)} · {project.origin}
              {project.detail && ` · ${project.detail}`} · {project.year}
            </p>
            <h3 className="v4-spread-title">{project.title}</h3>
            <p className="v4-card-summary">{project.summary}</p>
            <ul className="v4-chips" aria-label="Technologies">
              {project.stack.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link
              href={`/work/${project.slug}`}
              className="v4-card-cta"
              aria-label={`View case: ${project.title}`}
              data-cursor="View"
              onPointerEnter={playTick}
            >
              View case <span aria-hidden="true">→</span>
            </Link>
          </div>
        </li>
      ))}
    </ol>
  );
}
