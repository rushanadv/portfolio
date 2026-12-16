"use client";

import Image from "next/image";
import Link from "next/link";
import { flushSync } from "react-dom";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Flip } from "gsap/Flip";
import { site, type Project, type ProjectOrigin } from "@/content/site";
import { projectCover } from "@/lib/projectMedia";
import { gsap } from "@/lib/gsap";
import { scrambleGlyphs } from "@/lib/scrambleGlyphs";
import { setAudioMotion } from "@/lib/audio";
import { SignalControls } from "../../shell/SignalControls";
import { switchChannel } from "../../shell/InterfacePolish";
import { OriginStamp } from "./OriginStamp";
import styles from "./workArchive.module.css";

const projects = site.projects.filter(
  ({ title, links }) => !title.startsWith("[") && (links.live || links.source),
);
const allTags = [...new Set(projects.flatMap(({ stack }) => stack))].sort();
const origins = ["", "hackathon", "startup", "event", "personal"] as const;
type OriginFilter = ProjectOrigin["kind"] | "";
const previewMedia =
  "(min-width: 768px) and (hover: hover) and (pointer: fine)";
const motionMedia = "(prefers-reduced-motion: no-preference)";
const clamp = gsap.utils.clamp;

export function WorkArchive({
  previews,
}: {
  previews: Record<string, string>;
}) {
  const [filter, setFilter] = useState("");
  const [origin, setOrigin] = useState<OriginFilter>("");
  const [active, setActive] = useState<Project | null>(null);
  const [previewProject, setPreviewProject] = useState<Project | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const float = useRef<HTMLDivElement>(null);
  const revealedStamps = useRef(new Set<string>());
  const flip = useRef<gsap.core.Timeline | null>(null);
  const decode = useRef(
    new Map<HTMLElement, { text: string; starts: number; step: number }>(),
  );
  const focus = useRef<{ project: Project; row: HTMLAnchorElement } | null>(
    null,
  );
  const hover = useRef<Project | null>(null);
  const follower = useRef({
    x: 0,
    y: 0,
    toX: 0,
    toY: 0,
    tilt: 0,
    horizontal: 0,
    pointerX: 0,
    pointerY: 0,
    lastAt: 0,
    positioned: false,
    active: false,
  });
  const preview = previewProject
    ? (previews[previewProject.slug] ?? projectCover(previewProject))
    : null;

  function scramble(row: HTMLElement, delay = 0) {
    if (!matchMedia(motionMedia).matches) return;
    const title = row.querySelector<HTMLElement>("[data-archive-title]");
    const text = title?.dataset.archiveTitle;
    if (title && text)
      decode.current.set(title, {
        text,
        starts: performance.now() + delay,
        step: -1,
      });
  }

  useEffect(() => {
    if (!list.current) return;
    const node = list.current;
    const motion = matchMedia(motionMedia);
    const fine = matchMedia(previewMedia);
    const card = float.current;
    const position = follower.current;
    const decodes = decode.current;
    gsap.registerPlugin(Flip);
    let previousY = window.scrollY;
    let skew = 0;
    let lastSkew = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const entering = entries.filter(({ isIntersecting }) => isIntersecting);
        entering.forEach(({ target }, i) => {
          observer.unobserve(target);
          if (!(target instanceof HTMLElement)) return;
          target.style.setProperty("--reveal-delay", `${i * 54}ms`);
          target.dataset.entered = "";
          scramble(target, i * 54);
        });
      },
      { threshold: 0.18 },
    );
    node
      .querySelectorAll("[data-archive-row]")
      .forEach((row) => observer.observe(row));

    const tick = (_: number, dt: number) => {
      const y = window.scrollY;
      const speed = (y - previousY) / Math.max(dt, 1);
      previousY = y;
      setAudioMotion(Math.min(1, Math.abs(speed) / 1.5));
      const animate = motion.matches;
      skew += ((animate ? clamp(-4, 4, speed * 3) : 0) - skew) * 0.2;
      if (Math.abs(skew) < 0.03) skew = 0;
      const rounded = Math.round(skew * 20) / 20;
      if (rounded !== lastSkew) {
        node.style.setProperty("--archive-skew", `${rounded}deg`);
        lastSkew = rounded;
      }
      if (card && position.active && fine.matches) {
        const smoothing = animate ? 0.12 : 1;
        position.x += (position.toX - position.x) * smoothing;
        position.y += (position.toY - position.y) * smoothing;
        position.tilt +=
          ((animate ? position.horizontal : 0) - position.tilt) * 0.17;
        position.horizontal *= 0.81;
        card.style.transform = `translate3d(${position.x}px,${position.y}px,0) rotate(${position.tilt}deg) skewX(${rounded}deg)`;
      }
      const time = performance.now();
      for (const [title, entry] of decodes) {
        const progress = (time - entry.starts) / 390;
        if (!animate || progress >= 1) {
          title.textContent = entry.text;
          decodes.delete(title);
        } else if (progress >= 0) {
          const step = Math.floor(progress * 16);
          if (entry.step !== step) {
            entry.step = step;
            title.textContent = scrambleGlyphs(entry.text, step + 1, progress);
          }
        }
      }
    };
    gsap.ticker.add(tick);
    return () => {
      observer.disconnect();
      gsap.ticker.remove(tick);
      flip.current?.kill();
      for (const [title, { text }] of decodes) title.textContent = text;
      decodes.clear();
    };
  }, []);

  function show(
    row: HTMLAnchorElement,
    project: Project,
    clientX?: number,
    clientY?: number,
  ) {
    const position = follower.current;
    const pointer = clientX !== undefined && clientY !== undefined;
    const width = Math.min(360, window.innerWidth * 0.32);
    const height = width / 1.6;
    const margin = 16;
    const bounds = pointer ? null : row.getBoundingClientRect();
    const x = clientX ?? (bounds ? bounds.right - width - 40 : margin);
    const y = clientY ?? (bounds ? bounds.bottom : margin);
    const toX = clamp(
      margin,
      window.innerWidth - width - margin,
      x + (pointer ? 30 : 0),
    );
    const toY = clamp(
      margin,
      window.innerHeight - height - margin,
      y + (y + height + 36 < window.innerHeight ? 25 : -height - 25),
    );
    const card = float.current;
    if (!position.positioned && card) {
      position.x = toX;
      position.y = toY;
      card.style.transform = `translate3d(${toX}px,${toY}px,0)`;
      position.positioned = true;
    }
    position.toX = toX;
    position.toY = toY;
    position.active = true;
    setActive(project);
    setPreviewProject(project);
  }

  function aim(
    event: PointerEvent<HTMLAnchorElement>,
    project: Project,
    entering = false,
  ) {
    if (event.pointerType === "touch" || !matchMedia(previewMedia).matches)
      return;
    const position = follower.current;
    const dt = event.timeStamp - position.lastAt;
    position.horizontal =
      !entering && dt > 0 && dt < 120
        ? clamp(
            -6,
            6,
            ((event.clientX -
              position.pointerX +
              (event.clientY - position.pointerY) * 0.35) /
              Math.max(8, dt)) *
              2.3,
          )
        : 0;
    position.pointerX = event.clientX;
    position.pointerY = event.clientY;
    position.lastAt = event.timeStamp;
    if (entering || hover.current !== project) {
      hover.current = project;
      scramble(event.currentTarget);
      show(event.currentTarget, project, event.clientX, event.clientY);
    } else {
      const width = Math.min(360, window.innerWidth * 0.32);
      const height = width / 1.6;
      position.toX = clamp(
        16,
        window.innerWidth - width - 16,
        event.clientX + 30,
      );
      position.toY = clamp(
        16,
        window.innerHeight - height - 16,
        event.clientY +
          (event.clientY + height + 36 < window.innerHeight
            ? 25
            : -height - 25),
      );
    }
  }

  function clearActive() {
    follower.current.active = false;
    follower.current.positioned = false;
    follower.current.tilt = follower.current.horizontal = 0;
    setActive(null);
  }

  function leave() {
    hover.current = null;
    if (focus.current) show(focus.current.row, focus.current.project);
    else clearActive();
  }

  function navigateRows(event: KeyboardEvent<HTMLAnchorElement>) {
    const direction = {
      ArrowUp: -1,
      ArrowLeft: -1,
      ArrowDown: 1,
      ArrowRight: 1,
    }[event.key];
    if (!direction || !list.current) return;
    const links = [
      ...list.current.querySelectorAll<HTMLAnchorElement>(
        "li[aria-hidden=false] > a",
      ),
    ];
    const index = links.indexOf(event.currentTarget);
    if (index < 0 || links.length < 2) return;
    event.preventDefault();
    links[(index + direction + links.length) % links.length].focus();
  }

  function changeFilters(tag: string, byOrigin: OriginFilter) {
    if (tag === filter && byOrigin === origin) return;
    const rows =
      list.current?.querySelectorAll<HTMLElement>("[data-archive-row]");
    flip.current?.progress(1);
    const state =
      rows?.length && matchMedia(motionMedia).matches
        ? Flip.getState(rows)
        : null;
    hover.current = focus.current = null;
    clearActive();
    flushSync(() => {
      setFilter(tag);
      setOrigin(byOrigin);
    });
    if (!state) return;
    flip.current = Flip.from(state, {
      duration: 0.4,
      ease: "power3.inOut",
      absoluteOnLeave: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0 },
          { opacity: 1, duration: 0.25, clearProps: "opacity" },
        ),
      onLeave: (elements) => gsap.to(elements, { opacity: 0, duration: 0.18 }),
    });
  }

  const shown = projects.filter(
    (project) =>
      (!filter || project.stack.includes(filter)) &&
      (!origin || project.origin?.kind === origin),
  );

  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        <Link href="/#work" onNavigate={switchChannel}>
          ← SIGNAL
        </Link>
        <SignalControls />
      </header>
      <h1>Work archive</h1>
      <div className={styles.filters} role="group" aria-label="Filter by stack">
        {["", ...allTags].map((tag) => (
          <button
            type="button"
            aria-pressed={filter === tag}
            key={tag}
            onClick={() => changeFilters(tag, origin)}
          >
            {tag || "All stacks"}
          </button>
        ))}
      </div>
      <div
        className={styles.filters}
        role="group"
        aria-label="Filter by origin"
      >
        {origins.map((kind) => (
          <button
            type="button"
            aria-pressed={origin === kind}
            key={kind}
            onClick={() => changeFilters(filter, kind)}
          >
            {kind || "All origins"}
          </button>
        ))}
      </div>
      <p className="sr-only" role="status">
        {shown.length} {shown.length === 1 ? "project" : "projects"}
      </p>
      <ol
        ref={list}
        className={styles.list}
        aria-label="Projects"
        data-active={active?.slug}
      >
        {projects.map((project, i) => {
          const visible = shown.includes(project);
          return (
            <li
              key={project.slug}
              className={styles.row}
              data-archive-row
              data-flip-id={project.slug}
              aria-hidden={!visible}
              data-filtered={!visible ? "" : undefined}
              data-active={active === project ? "" : undefined}
            >
              <Link
                href={`/work/${project.slug}`}
                tabIndex={visible ? undefined : -1}
                data-no-hover-scramble=""
                onNavigate={switchChannel}
                onPointerEnter={(event) => aim(event, project, true)}
                onPointerMove={(event) => aim(event, project)}
                onPointerLeave={leave}
                onFocus={(event) => {
                  if (!event.currentTarget.matches(":focus-visible")) return;
                  focus.current = { row: event.currentTarget, project };
                  scramble(event.currentTarget);
                  show(event.currentTarget, project);
                }}
                onBlur={() => {
                  focus.current = null;
                  if (!hover.current) clearActive();
                }}
                onKeyDown={navigateRows}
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
                  {project.coverImage && (
                    <OriginStamp
                      origin={project.origin}
                      placement="thumbnail"
                    />
                  )}
                </div>
                <span className={styles.identity}>
                  <span className="sr-only">{project.title}</span>
                  <span
                    className={styles.title}
                    aria-hidden="true"
                    data-archive-title={project.title}
                  >
                    {project.title}
                  </span>
                  {project.featured && (
                    <small className={styles.featured}>★ featured</small>
                  )}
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
                <span className={styles.stack}>
                  {project.stack.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  ↗
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      {shown.length === 0 && (
        <p className={styles.empty}>No projects match these filters.</p>
      )}
      <div
        ref={float}
        className={styles.preview}
        aria-hidden="true"
        data-open={active ? "" : undefined}
      >
        {preview && (
          <div key={previewProject?.slug} className={styles.previewFrame}>
            <Image
              src={preview}
              alt=""
              fill
              sizes="360px"
              loading="eager"
              onLoad={(event) =>
                event.currentTarget.parentElement?.setAttribute(
                  "data-loaded",
                  "",
                )
              }
            />
            <span className={styles.dissolve}>{"#+=01/<>".repeat(90)}</span>
          </div>
        )}
        {previewProject?.coverImage && previewProject.origin && active && (
          <OriginStamp
            key={`${previewProject.slug}-stamp`}
            origin={previewProject.origin}
            placement="cover"
            animate={!revealedStamps.current.has(previewProject.origin.label)}
            onReveal={(label) => revealedStamps.current.add(label)}
          />
        )}
      </div>
    </main>
  );
}
