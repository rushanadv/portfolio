"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { dots } from "@/lib/dots/api";
import { dotsConfig } from "@/lib/dots/config";
import { getSpotlightFormationId } from "@/lib/dots/siteFormations";
import { registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { playTick } from "@/lib/v4/sound";
import { useV4, v4Signal } from "@/lib/v4/store";
import { stageState } from "./stage/stageState";

export interface SpotlightProject {
  slug: string;
  title: string;
  year: number;
  role: string;
  origin: string;
  detail: string;
  summary: string;
  stack: string[];
  cover: string | null;
  liveUrl: string;
  sourceUrl: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function dispatchSpotlightExit(x?: number, y?: number) {
  window.dispatchEvent(
    new CustomEvent("v4:spotlight-collapse", {
      detail: { x, y },
    }),
  );
}

/**
 * Interactive exhibition spotlight stage for featured projects:
 * - Bone-white circular spotlight expands behind the WebGL stage
 * - Inside the disc, particles invert to ink with NormalBlending
 * - Desktop: left/right hotspots + scroll progression + side brief drawer
 * - Phone: full-width disc + swipeable horizontal chips + bottom sheet
 */
export function ProjectsSpotlight({
  projects,
}: {
  projects: SpotlightProject[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [morphing, setMorphing] = useState(false);
  const intro = useV4((state) => state.intro);

  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const hotspotRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const activeIndexRef = useRef(0);
  activeIndexRef.current = activeIndex;
  const expandRef = useRef({
    enter: 0,
    exit: 0,
    collapsing: false,
    collapseX: 0,
    collapseY: 0,
    hoverOverrideUntil: 0,
    pointerX: 0,
    pointerY: 0,
    chipScrollTimer: 0,
    morphTimer: 0,
    scrollLockedByUser: false,
  });

  useEffect(() => {
    const st = expandRef.current;
    return () => {
      window.clearTimeout(st.morphTimer);
    };
  }, []);

  const panelId = useId();
  const activeProject = projects[activeIndex] ?? projects[0];

  const selectProject = useCallback(
    (
      index: number,
      source: "scroll" | "hover" | "focus" | "click" | "swipe",
    ) => {
      const clamped = Math.max(0, Math.min(projects.length - 1, index));
      const project = projects[clamped];
      if (!project) return;

      const formationId = getSpotlightFormationId(
        project.slug,
        dotsConfig.workMode,
      );
      v4Signal.workCard = clamped;
      v4Signal.spotlight.formationId = formationId;

      if (source !== "scroll") {
        expandRef.current.hoverOverrideUntil = performance.now() + 900;
        expandRef.current.scrollLockedByUser = source === "click";
        playTick();
      }

      if (clamped !== activeIndexRef.current) {
        activeIndexRef.current = clamped;
        setActiveIndex(clamped);
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!calm) {
          window.clearTimeout(expandRef.current.morphTimer);
          setMorphing(true);
          expandRef.current.morphTimer = window.setTimeout(
            () => setMorphing(false),
            340,
          );
        }
        void dots.morphTo(formationId, { duration: 520, holdMs: 800 });
      }
    },
    [projects],
  );

  // Keep chip strip centered on the active project on phones when changed via arrows/scroll.
  useEffect(() => {
    const chip = chipRefs.current[activeIndex];
    const rail = railRef.current;
    if (!chip || !rail || window.innerWidth >= 768) return;
    const left = chip.offsetLeft - rail.clientWidth / 2 + chip.clientWidth / 2;
    rail.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [activeIndex]);

  // Sync light spotlight disc CSS vars and WebGL spotlight coordinates once live.
  useEffect(() => {
    const first = projects[0];
    if (first) {
      v4Signal.spotlight.formationId = getSpotlightFormationId(
        first.slug,
        dotsConfig.workMode,
      );
    }
    if (intro !== "live") return;
    registerScrollTrigger();
    const track = trackRef.current;
    const circle = circleRef.current;
    if (!track || !circle) return;

    const backdropLight =
      document.querySelector<HTMLElement>(".v4-backdrop-light");
    const root = document.documentElement;
    const st = expandRef.current;
    st.pointerX = window.innerWidth * 0.5;
    st.pointerY = window.innerHeight * 0.5;

    const syncDisc = () => {
      const rect = circle.getBoundingClientRect();
      const rawExpand = Math.max(0, Math.min(1, st.enter * (1 - st.exit)));
      const expand = st.collapsing ? 0 : rawExpand;
      const inView = rect.bottom > -120 && rect.top < window.innerHeight + 120;
      const cx =
        st.collapsing && st.collapseX > 0
          ? st.collapseX
          : rect.left + rect.width * 0.5;
      const cy =
        st.collapsing && st.collapseY > 0
          ? st.collapseY
          : rect.top + rect.height * 0.5;
      const radiusPx = rect.width * 0.5 * expand;

      if (inView && (expand > 0.01 || st.collapsing)) {
        root.setAttribute("data-v4-spotlight", "");
      } else {
        root.removeAttribute("data-v4-spotlight");
      }

      if (backdropLight) {
        backdropLight.dataset.collapsing = st.collapsing ? "1" : "0";
        backdropLight.style.setProperty("--spot-x", `${cx.toFixed(1)}px`);
        backdropLight.style.setProperty("--spot-y", `${cy.toFixed(1)}px`);
        backdropLight.style.setProperty(
          "--spot-size",
          `${Math.max(1, rect.width).toFixed(1)}px`,
        );
        backdropLight.style.setProperty("--spot-scale", expand.toFixed(4));
        backdropLight.style.setProperty(
          "--spot-opacity",
          inView && (expand > 0.005 || st.collapsing) ? "1" : "0",
        );
      }

      const k = Math.max(0.0001, stageState.unit);
      v4Signal.spotlight.active = inView && expand > 0.04;
      v4Signal.spotlight.tone = inView ? expand : 0;
      v4Signal.spotlight.cx = (cx - window.innerWidth * 0.5) * k;
      v4Signal.spotlight.cy = -(cy - window.innerHeight * 0.5) * k;
      v4Signal.spotlight.radiusWorld = radiusPx * k;
      v4Signal.spotlight.lens = inView && expand > 0.55 ? 1 : 0;
    };

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDesktop = () => window.innerWidth >= 768 && !calm;

    const enterTrigger = ScrollTrigger.create({
      trigger: track,
      start: () => (isDesktop() ? "top 95%" : "top 92%"),
      end: () => (isDesktop() ? "top 58%" : "top 54%"),
      scrub: true,
      onUpdate: (self) => {
        st.enter = self.progress;
        syncDisc();
      },
      onEnter: () => {
        st.collapsing = false;
        syncDisc();
      },
      onLeaveBack: () => {
        st.enter = 0;
        syncDisc();
      },
    });

    const exitTrigger = ScrollTrigger.create({
      trigger: track,
      start: () => (isDesktop() ? "bottom 96%" : "bottom 42%"),
      end: () => (isDesktop() ? "bottom 28%" : "bottom top"),
      scrub: true,
      onUpdate: (self) => {
        st.exit = self.progress;
        syncDisc();
      },
      onEnterBack: () => {
        st.collapsing = false;
        syncDisc();
      },
      onLeave: () => {
        st.exit = 1;
        st.scrollLockedByUser = false;
        setPanelOpen(false);
        syncDisc();
      },
    });

    const stepTrigger = ScrollTrigger.create({
      trigger: track,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        if (!isDesktop() || st.scrollLockedByUser) return;
        if (performance.now() < st.hoverOverrideUntil) return;
        const idx = Math.min(
          projects.length - 1,
          Math.floor(self.progress * projects.length),
        );
        selectProject(idx, "scroll");
      },
    });

    let raf = 0;
    const pumpSync = () => {
      if (!document.hidden) syncDisc();
      raf = requestAnimationFrame(pumpSync);
    };

    // Keep WebGL disc bounds locked while panel opens/closes or browser resizes.
    const onScrollOrResize = () => {
      syncDisc();
    };
    const onPointerMove = (e: PointerEvent) => {
      st.pointerX = e.clientX;
      st.pointerY = e.clientY;
    };
    const onCollapse = (event: Event) => {
      const detail = (event as CustomEvent<{ x?: number; y?: number }>).detail;
      const rect = circle.getBoundingClientRect();
      st.collapseX =
        detail?.x && detail.x > 0
          ? detail.x
          : st.pointerX || rect.left + rect.width * 0.5;
      st.collapseY =
        detail?.y && detail.y > 0
          ? detail.y
          : st.pointerY || rect.top + rect.height * 0.5;
      st.collapsing = true;
      syncDisc();
    };

    const resizeObs = new ResizeObserver(() => syncDisc());
    resizeObs.observe(circle);
    if (stageRef.current) resizeObs.observe(stageRef.current);

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("v4:spotlight-collapse", onCollapse);
    raf = requestAnimationFrame(pumpSync);

    return () => {
      cancelAnimationFrame(raf);
      enterTrigger.kill();
      exitTrigger.kill();
      stepTrigger.kill();
      resizeObs.disconnect();
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("v4:spotlight-collapse", onCollapse);
      root.removeAttribute("data-v4-spotlight");
      if (backdropLight) {
        backdropLight.style.setProperty("--spot-scale", "0");
        backdropLight.style.setProperty("--spot-opacity", "0");
      }
      v4Signal.spotlight.active = false;
      v4Signal.spotlight.tone = 0;
      v4Signal.spotlight.radiusWorld = 0;
      v4Signal.spotlight.lens = 0;
    };
  }, [intro, projects, selectProject]);

  // Esc closes the detail panel and returns focus to the active hotspot.
  useEffect(() => {
    if (!panelOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setPanelOpen(false);
      expandRef.current.scrollLockedByUser = false;
      const isPhone = window.innerWidth < 768;
      const target = isPhone
        ? chipRefs.current[activeIndexRef.current]
        : hotspotRefs.current[activeIndexRef.current];
      target?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [panelOpen]);

  const handleHotspotKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = projects.length;
    let next = -1;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (index + 1) % total;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      next = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = total - 1;
    }
    if (next >= 0) {
      event.preventDefault();
      selectProject(next, "focus");
      const target =
        window.innerWidth < 768
          ? chipRefs.current[next]
          : hotspotRefs.current[next];
      target?.focus();
    }
  };

  const handleRailScroll = () => {
    const rail = railRef.current;
    if (!rail) return;
    window.clearTimeout(expandRef.current.chipScrollTimer);
    expandRef.current.chipScrollTimer = window.setTimeout(() => {
      const center = rail.scrollLeft + rail.clientWidth * 0.5;
      let bestIdx = activeIndexRef.current;
      let bestDist = Infinity;
      chipRefs.current.forEach((chip, i) => {
        if (!chip) return;
        const chipCenter = chip.offsetLeft + chip.clientWidth * 0.5;
        const dist = Math.abs(chipCenter - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      });
      if (bestIdx !== activeIndexRef.current) {
        selectProject(bestIdx, "swipe");
      }
    }, 80);
  };

  const handleLeaveToRoute = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    dispatchSpotlightExit(event.clientX, event.clientY);
  };

  if (!activeProject) return null;

  return (
    <div
      className="v4-spotlight-track"
      id="projects-spotlight-track"
      ref={trackRef}
    >
      <div
        id="projects-spotlight-entry"
        className="v4-spotlight-sentinel v4-spotlight-sentinel--entry"
        aria-hidden="true"
      />
      <div
        id="projects-spotlight-exit"
        className="v4-spotlight-sentinel v4-spotlight-sentinel--exit"
        aria-hidden="true"
      />

      <div
        className="v4-spotlight-stage"
        ref={stageRef}
        data-panel={panelOpen ? "open" : "closed"}
      >
        <div className="v4-spotlight-topbar">
          <p className="v4-label v4-spotlight-hint">
            Hover to explore <span aria-hidden="true">·</span> Select for brief
          </p>
          <p className="v4-label v4-spotlight-step" aria-live="polite">
            {pad(activeIndex + 1)} / {pad(projects.length)} —{" "}
            {activeProject.title}
          </p>
        </div>

        <div className="v4-spotlight-arena">
          <div
            className="v4-spotlight-hotspots"
            role="group"
            aria-label="Featured projects"
          >
            {projects.map((project, i) => {
              const isSelected = activeIndex === i;
              const side =
                i < Math.ceil(projects.length / 2) ? "left" : "right";
              return (
                <button
                  key={project.slug}
                  ref={(el) => {
                    hotspotRefs.current[i] = el;
                  }}
                  type="button"
                  className="v4-hotspot"
                  data-side={side}
                  data-slot={i}
                  data-active={isSelected || undefined}
                  aria-pressed={isSelected}
                  aria-expanded={panelOpen && isSelected}
                  aria-controls={panelId}
                  data-cursor={panelOpen && isSelected ? "Hide" : "Open"}
                  onMouseEnter={() => {
                    selectProject(i, "hover");
                  }}
                  onMouseLeave={() => {
                    expandRef.current.hoverOverrideUntil = 0;
                  }}
                  onFocus={() => {
                    selectProject(i, "focus");
                  }}
                  onClick={() => {
                    if (panelOpen && isSelected) {
                      setPanelOpen(false);
                      expandRef.current.scrollLockedByUser = false;
                    } else {
                      selectProject(i, "click");
                      setPanelOpen(true);
                    }
                  }}
                  onKeyDown={(e) => handleHotspotKeyDown(e, i)}
                >
                  <span className="v4-hotspot-head">
                    <span className="v4-hotspot-idx">{pad(i + 1)}</span>
                    <span className="v4-hotspot-year">{project.year}</span>
                  </span>
                  <span className="v4-hotspot-name">{project.title}</span>
                  <span className="v4-hotspot-origin">{project.origin}</span>
                </button>
              );
            })}
          </div>

          <div className="v4-spotlight-center">
            <div className="v4-spotlight-circle" ref={circleRef}>
              <div
                className="v4-formation v4-spotlight-anchor"
                data-dots="spotlight"
                data-dots-trigger="#projects-spotlight-entry"
                data-dots-end-trigger="#projects-spotlight-exit"
                aria-hidden="true"
              />
              <div
                className="v4-spotlight-cover"
                data-morphing={morphing ? "1" : "0"}
              >
                {projects.map((project, i) => {
                  const isCurrent = i === activeIndex;
                  return (
                    <div
                      key={project.slug}
                      className="v4-spotlight-frame"
                      data-active={isCurrent ? "1" : "0"}
                      aria-hidden={!isCurrent || undefined}
                    >
                      {project.cover ? (
                        <Image
                          src={project.cover}
                          alt={`${project.title} — ${project.summary}`}
                          fill
                          priority={i === 0}
                          sizes="(max-width: 767px) 84vw, 440px"
                        />
                      ) : (
                        <div className="v4-spotlight-typo">
                          <span className="v4-label">
                            {pad(i + 1)} · {project.role}
                          </span>
                          <strong>{project.title}</strong>
                          <span className="v4-label">
                            {project.stack.slice(0, 3).join(" · ")}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="v4-spotlight-readout">
              <div className="v4-spotlight-readout-head">
                <strong>
                  <span className="v4-hotspot-idx">{pad(activeIndex + 1)}</span>{" "}
                  {activeProject.title}
                </strong>
                <span className="v4-label">
                  {activeProject.origin} · {activeProject.year}
                </span>
              </div>
              <p className="v4-spotlight-readout-line">
                {activeProject.summary}
              </p>
              <div className="v4-spotlight-readout-actions">
                <Link
                  href={`/projects/${activeProject.slug}`}
                  className="v4-card-cta"
                  data-cursor="Open"
                  onClick={handleLeaveToRoute}
                >
                  Case study <span aria-hidden="true">→</span>
                </Link>
                {activeProject.liveUrl && (
                  <a
                    href={activeProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v4-spotlight-ext"
                    data-cursor="Open"
                  >
                    Live site <span aria-hidden="true">↗</span>
                  </a>
                )}
                <button
                  type="button"
                  className="v4-spotlight-inspect"
                  data-cursor={panelOpen ? "Hide" : "Brief"}
                  onClick={() => {
                    if (panelOpen) {
                      setPanelOpen(false);
                      expandRef.current.scrollLockedByUser = false;
                    } else {
                      expandRef.current.scrollLockedByUser = true;
                      setPanelOpen(true);
                    }
                  }}
                >
                  {panelOpen ? "Hide brief" : "Open brief"}
                </button>
              </div>
            </div>
          </div>

          {panelOpen && (
            <>
              <div
                className="v4-spotlight-scrim"
                aria-hidden="true"
                onClick={() => {
                  setPanelOpen(false);
                  expandRef.current.scrollLockedByUser = false;
                }}
              />
              <aside
                id={panelId}
                className="v4-spotlight-panel"
                aria-label={`${activeProject.title} brief`}
              >
                <div className="v4-spotlight-panel-head">
                  <p className="v4-label">
                    {pad(activeIndex + 1)}/{pad(projects.length)} ·{" "}
                    {activeProject.origin}
                    {activeProject.detail &&
                      ` · ${activeProject.detail}`} · {activeProject.year}
                  </p>
                  <button
                    type="button"
                    className="v4-spotlight-close"
                    aria-label="Close project brief"
                    data-cursor="Close"
                    onClick={() => {
                      setPanelOpen(false);
                      expandRef.current.scrollLockedByUser = false;
                      const target =
                        window.innerWidth < 768
                          ? chipRefs.current[activeIndex]
                          : hotspotRefs.current[activeIndex];
                      target?.focus();
                    }}
                  >
                    Close
                  </button>
                </div>

                <h3 className="v4-spotlight-panel-title">
                  {activeProject.title}
                </h3>
                <p className="v4-spotlight-summary">{activeProject.summary}</p>

                <dl className="v4-spotlight-meta">
                  <div>
                    <dt className="v4-label">Role</dt>
                    <dd>{activeProject.role}</dd>
                  </div>
                  <div>
                    <dt className="v4-label">Year</dt>
                    <dd>{activeProject.year}</dd>
                  </div>
                </dl>

                <ul className="v4-chips" aria-label="Technologies">
                  {activeProject.stack.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>

                <div className="v4-spotlight-actions">
                  <Link
                    href={`/projects/${activeProject.slug}`}
                    className="v4-card-cta"
                    data-cursor="Open"
                    onClick={handleLeaveToRoute}
                  >
                    Case study <span aria-hidden="true">→</span>
                  </Link>
                  {activeProject.liveUrl && (
                    <a
                      href={activeProject.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="v4-spotlight-ext"
                      data-cursor="Open"
                    >
                      Live site <span aria-hidden="true">↗</span>
                    </a>
                  )}
                  {activeProject.sourceUrl && (
                    <a
                      href={activeProject.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="v4-spotlight-ext"
                      data-cursor="Open"
                    >
                      Source <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </div>
              </aside>
            </>
          )}
        </div>

        {/* Phone horizontal snap chip strip */}
        <div
          className="v4-spotlight-chips"
          ref={railRef}
          onScroll={handleRailScroll}
          role="group"
          aria-label="Featured projects"
        >
          {projects.map((project, i) => {
            const isSelected = activeIndex === i;
            return (
              <button
                key={project.slug}
                ref={(el) => {
                  chipRefs.current[i] = el;
                }}
                type="button"
                className="v4-spotlight-chip"
                data-active={isSelected || undefined}
                aria-pressed={isSelected}
                aria-expanded={panelOpen && isSelected}
                aria-controls={panelId}
                onClick={() => {
                  selectProject(i, "click");
                  setPanelOpen(true);
                }}
                onKeyDown={(e) => handleHotspotKeyDown(e, i)}
              >
                <span className="v4-label">{pad(i + 1)}</span>
                <span>{project.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
