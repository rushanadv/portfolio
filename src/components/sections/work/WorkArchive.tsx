"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { site, type Project } from "@/content/site";
import { projectCover } from "@/lib/projectMedia";
import { gsap } from "@/lib/gsap";
import { setAudioMotion } from "@/lib/audio";
import { SignalControls } from "../../shell/SignalControls";
import { switchChannel } from "../../shell/InterfacePolish";
import { OriginStamp } from "./OriginStamp";
import styles from "./workArchive.module.css";

const projects = site.projects.filter(
  ({ title, links }) => !title.startsWith("[") && (links.live || links.source),
);
const allTags = [...new Set(projects.flatMap(({ stack }) => stack))].sort();
const previewMedia =
  "(min-width: 768px) and (hover: hover) and (pointer: fine)";

export function WorkArchive({
  previews,
}: {
  previews: Record<string, string>;
}) {
  const [filter, setFilter] = useState("");
  const [active, setActive] = useState<Project | null>(null);
  const float = useRef<HTMLDivElement>(null);
  const revealedStamps = useRef(new Set<string>());
  const preview = active
    ? (previews[active.slug] ?? projectCover(active))
    : null;

  useEffect(() => {
    let previous = window.scrollY;
    const tick = (_: number, dt: number) => {
      const y = window.scrollY;
      setAudioMotion(
        Math.min(1, Math.abs(y - previous) / Math.max(dt, 1) / 1.5),
      );
      previous = y;
    };
    const hide = () => setActive(null);
    gsap.ticker.add(tick);
    window.addEventListener("scroll", hide, { passive: true });
    window.addEventListener("resize", hide);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("scroll", hide);
      window.removeEventListener("resize", hide);
    };
  }, []);

  function positionPreview(
    event: PointerEvent<HTMLAnchorElement>,
    project: Project,
  ) {
    const card = float.current;
    if (
      !card ||
      event.pointerType !== "mouse" ||
      !matchMedia(previewMedia).matches
    )
      return;

    const row = event.currentTarget.getBoundingClientRect();
    const margin = 16;
    const availableAbove = row.top - margin * 2;
    const availableBelow = window.innerHeight - row.bottom - margin * 2;
    const below = availableBelow >= availableAbove;
    const width = Math.min(360, window.innerWidth * 0.32);
    const height = Math.min(
      width / 1.6,
      below ? availableBelow : availableAbove,
    );
    if (height < 75) {
      setActive(null);
      return;
    }
    const x = gsap.utils.clamp(
      margin,
      window.innerWidth - width - margin,
      event.clientX + 24,
    );
    const y = below
      ? Math.max(row.bottom + margin, event.clientY + 56)
      : Math.min(row.top - height - margin, event.clientY - height - 56);
    card.style.setProperty("--preview-x", `${x}px`);
    card.style.setProperty(
      "--preview-y",
      `${gsap.utils.clamp(margin, window.innerHeight - height - margin, y)}px`,
    );
    card.style.setProperty("--preview-width", `${width}px`);
    card.style.setProperty("--preview-height", `${height}px`);
    setActive(project);
  }

  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        <Link href="/#work" onNavigate={switchChannel}>
          ← SIGNAL
        </Link>
        <SignalControls />
      </header>
      <h1>Work archive</h1>
      <div className={styles.filters} role="group" aria-label="Filter projects">
        {["", ...allTags].map((tag) => (
          <button
            type="button"
            aria-pressed={filter === tag}
            key={tag}
            onClick={() => {
              setActive(null);
              setFilter(tag);
            }}
          >
            {tag || "All"}
          </button>
        ))}
      </div>
      <ol className={styles.list} aria-label="Projects">
        {projects.map((project, i) =>
          !filter || project.stack.includes(filter) ? (
            <li key={project.slug} className={styles.row}>
              <Link
                href={`/work/${project.slug}`}
                data-no-hover-scramble=""
                onNavigate={switchChannel}
                onPointerEnter={(event) => positionPreview(event, project)}
                onPointerMove={(event) => positionPreview(event, project)}
                onPointerLeave={() => setActive(null)}
              >
                <span className={styles.number} aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className={styles.thumbnail}>
                  <Image
                    src={projectCover(project)}
                    alt=""
                    width={256}
                    height={160}
                    sizes="112px"
                  />
                  <OriginStamp origin={project.origin} placement="thumbnail" />
                </div>
                <span className={styles.title} title={project.title}>
                  {project.title}
                </span>
                <span className={styles.role}>
                  {project.role}
                  {project.origin && (
                    <small className={styles.origin}>
                      {project.origin.label}
                    </small>
                  )}
                </span>
                <span className={styles.year}>{project.year}</span>
                <span
                  className={styles.stack}
                  title={project.stack.join(" · ")}
                >
                  {project.stack.join(" · ")}
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  ↗
                </span>
              </Link>
            </li>
          ) : null,
        )}
      </ol>
      <div
        ref={float}
        className={styles.preview}
        aria-hidden="true"
        hidden={!preview}
      >
        {preview && (
          <Image
            key={preview}
            src={preview}
            alt=""
            fill
            sizes="360px"
            loading="eager"
          />
        )}
        {active?.origin && (
          <OriginStamp
            key={active.slug}
            origin={active.origin}
            placement="cover"
            animate={!revealedStamps.current.has(active.origin.label)}
            onReveal={(label) => revealedStamps.current.add(label)}
          />
        )}
      </div>
    </main>
  );
}
