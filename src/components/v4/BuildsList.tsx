"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { playTick } from "@/lib/v4/sound";

export type BuildRow = {
  slug: string;
  title: string;
  originLabel: string;
  originDetail: string;
  summary: string;
  cover: string | null;
};

export function BuildsList({ builds }: { builds: BuildRow[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [shownCount, setShownCount] = useState(builds.length);

  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let done = false;
    let raf = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || done) return;
        done = true;
        observer.disconnect();
        const start = performance.now();
        const duration = 850;
        const step = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setShownCount(Math.round(eased * builds.length));
          if (t < 1) raf = requestAnimationFrame(step);
        };
        setShownCount(0);
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [builds.length]);

  return (
    <div ref={root} className="v4-builds" data-reveal>
      <h3 className="v4-label">
        Built under pressure —{" "}
        <span className="v4-builds-count" aria-label={String(builds.length)}>
          {shownCount}
        </span>{" "}
        events &amp; ventures
      </h3>
      <ul>
        {builds.map((project) => (
          <li key={project.slug} className="v4-build-item">
            <Link
              href={`/projects/${project.slug}`}
              className="v4-build-link"
              data-cursor="View"
              onPointerEnter={playTick}
            >
              <span className="v4-build-row">
                <span className="v4-build-origin">{project.originLabel}</span>
                <strong>{project.title}</strong>
                <small>{project.originDetail}</small>
              </span>
              <span className="v4-build-extra">
                <span className="v4-build-extra-inner">
                  <span className="v4-build-summary">{project.summary}</span>
                  {project.cover && (
                    <span className="v4-build-thumb" aria-hidden="true">
                      <Image
                        src={project.cover}
                        alt=""
                        width={160}
                        height={100}
                      />
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
