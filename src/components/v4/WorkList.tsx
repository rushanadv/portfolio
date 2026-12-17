"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { playTick } from "@/lib/v4/sound";

export type WorkRow = {
  slug: string;
  title: string;
  year: number;
  origin: string;
  summary: string;
  cover: string | null;
};

/** Project index with a cover image that trails the cursor on hover. */
export function WorkList({
  projects,
  start = 0,
}: {
  projects: WorkRow[];
  /** Numbering offset, when the list continues after other projects. */
  start?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const preview = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0, cx: 0, cy: 0 });

  useEffect(() => {
    const fine = matchMedia("(pointer: fine)").matches;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine) return;
    const onMove = (event: PointerEvent) => {
      pointer.current.x = event.clientX;
      pointer.current.y = event.clientY;
    };
    let frame = 0;
    const loop = () => {
      const p = pointer.current;
      const k = calm ? 1 : 0.14;
      const dx = p.x - p.cx;
      p.cx += dx * k;
      p.cy += (p.y - p.cy) * k;
      const el = preview.current;
      if (el)
        el.style.transform = `translate3d(${p.cx}px, ${p.cy}px, 0) translate(-50%, -50%) rotate(${Math.max(-8, Math.min(8, dx * 0.04))}deg)`;
      frame = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  const covers = projects.filter((project) => project.cover);

  return (
    <>
      <ol
        className="v4-work-list"
        data-reveal
        data-hovering={active !== null || undefined}
        onPointerLeave={() => setActive(null)}
      >
        {projects.map((project, i) => (
          <li key={project.slug} data-active={active === i || undefined}>
            <Link
              href={`/projects/${project.slug}`}
              data-cursor="View"
              onPointerEnter={() => {
                setActive(i);
                playTick();
              }}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              <span className="v4-work-num">
                {String(start + i + 1).padStart(2, "0")}
              </span>
              <span className="v4-work-title">{project.title}</span>
              <span className="v4-work-summary">{project.summary}</span>
              <span className="v4-work-origin">{project.origin}</span>
              <span className="v4-work-year">{project.year}</span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="v4-work-preview" ref={preview} aria-hidden="true">
        {covers.map((project) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={project.slug}
            src={project.cover!}
            alt=""
            loading="lazy"
            decoding="async"
            data-on={
              active !== null && projects[active]?.slug === project.slug
                ? ""
                : undefined
            }
          />
        ))}
      </div>
    </>
  );
}
