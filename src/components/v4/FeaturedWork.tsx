"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { onScrollFrame } from "@/lib/lenis";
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
  coverAlt: string;
  preview: string | null;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Featured projects as one-per-screen cards. The cover drifts slower than the
 * card (parallax) and the card nearest the middle turns the glass spine.
 */
export function FeaturedWork({ projects }: { projects: FeaturedCard[] }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const cards = [...root.querySelectorAll<HTMLElement>(".v4-card")];
    const layers = cards.map((card) =>
      card.querySelector<HTMLElement>(".v4-card-parallax"),
    );
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const active = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            const index = cards.indexOf(entry.target as HTMLElement);
            v4Signal.workCard = index;
            cards.forEach((card, i) =>
              card.toggleAttribute("data-active", i === index),
            );
          }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    cards.forEach((card) => active.observe(card));

    const stop = calm
      ? () => undefined
      : onScrollFrame(() => {
          const middle = innerHeight / 2;
          layers.forEach((layer) => {
            const box = layer?.parentElement?.getBoundingClientRect();
            if (
              !layer ||
              !box ||
              box.bottom < -80 ||
              box.top > innerHeight + 80
            )
              return;
            // −1 (card below the middle) … 1 (above): the image lags 8% behind.
            const p = Math.max(
              -1,
              Math.min(1, (middle - (box.top + box.height / 2)) / innerHeight),
            );
            layer.style.transform = `translate3d(0, ${(p * 8).toFixed(2)}%, 0)`;
          });
        });
    return () => {
      active.disconnect();
      stop();
    };
  }, []);

  return (
    <ol className="v4-cards" ref={list}>
      {projects.map((project, i) => (
        <li
          key={project.slug}
          className="v4-card"
          data-slug={project.slug}
          data-reveal
        >
          <div
            className="v4-card-dots"
            data-dots={`project:${project.slug}`}
            data-dots-trigger={`.v4-card[data-slug="${project.slug}"]`}
            aria-hidden="true"
          />
          <Link
            href={`/work/${project.slug}`}
            className="v4-card-link"
            data-cursor="View"
            onPointerEnter={playTick}
          >
            <span className="v4-card-media">
              <span className="v4-card-parallax">
                {project.cover && (
                  <Image
                    src={project.cover}
                    alt={project.coverAlt}
                    fill
                    sizes="(max-width: 900px) 100vw, 62vw"
                  />
                )}
                {project.preview && (
                  <Image
                    className="v4-card-alt"
                    src={project.preview}
                    alt=""
                    fill
                    sizes="(max-width: 900px) 100vw, 62vw"
                  />
                )}
              </span>
            </span>
            <span className="v4-card-body">
              <span className="v4-card-head">
                <span className="v4-label">
                  {pad(i + 1)}/{pad(projects.length)}
                </span>
                <span className="v4-card-title">{project.title}</span>
              </span>
              <span className="v4-card-info">
                <span className="v4-label v4-card-origin">
                  {project.origin}
                  {project.detail && ` · ${project.detail}`} — {project.year}
                </span>
                <span className="v4-card-summary">{project.summary}</span>
                <span className="v4-chips">
                  {project.stack.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </span>
                <span className="v4-card-cta">
                  View case <span aria-hidden="true">→</span>
                </span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
