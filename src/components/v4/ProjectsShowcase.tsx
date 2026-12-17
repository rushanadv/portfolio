"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { site, type Project } from "@/content/site";
import { dotsRuntime } from "@/lib/dots/config";
import { useFormation } from "@/lib/dots/useFormation";
import { holdSmoothScroll } from "@/lib/lenis";
import { drawProjectPosterCanvas } from "@/lib/v4/projectPoster";
import { playTick, playWhoosh } from "@/lib/v4/sound";
import { v4Signal } from "@/lib/v4/store";
import { navigateWithTransition } from "./PageTransition";
import { TransitionLink } from "./TransitionLink";

const projects: Project[] = [...site.projects].sort(
  (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
);
const TOTAL = projects.length;
const pad = (n: number) => String(n).padStart(2, "0");

function wrapIndex(i: number) {
  return ((i % TOTAL) + TOTAL) % TOTAL;
}

/** 2D poster preview for the CSS scroll-snap fallback strip. */
function FallbackPoster({
  project,
  index,
}: {
  project: Project;
  index: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const node = canvasRef.current;
    if (!node) return;
    drawProjectPosterCanvas(node, project, index, TOTAL);
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (canvasRef.current) {
          drawProjectPosterCanvas(canvasRef.current, project, index, TOTAL);
        }
      });
    }
  }, [project, index]);

  return (
    <canvas ref={canvasRef} className="v4-strip-fb-poster" aria-hidden="true" />
  );
}

/**
 * Curved cylinder showcase for `/projects`.
 * Drives WebGL curved shader panels inside StageCanvas on desktop/mobile WebGL,
 * and falls back cleanly to a CSS perspective + rotateY scroll-snap strip on 2D/low desktop.
 */
export function ProjectsShowcase() {
  useFormation("field");

  const [useDomFallback, setUseDomFallback] = useState(false);
  const [domActiveIdx, setDomActiveIdx] = useState(0);
  const [mobileActiveIdx, setMobileActiveIdx] = useState(0);
  const [focusedIdx, setFocusedIdx] = useState(-1);
  const [hoveredIdx, setHoveredIdx] = useState(-1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [expandingSlug, setExpandingSlug] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const indexElRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const cursorPillRef = useRef<HTMLDivElement>(null);
  const cursorPillTextRef = useRef<HTMLSpanElement>(null);
  const railRef = useRef<HTMLUListElement>(null);
  const domRowRef = useRef<HTMLDivElement>(null);
  const expandTimerRef = useRef(0);
  const expandRafRef = useRef(0);

  // Determine initial index (restoring the last viewed panel when coming back from /projects/[slug]).
  useLayoutEffect(() => {
    let startIndex = 0;
    try {
      const rememberedSlug =
        v4Signal.strip.lastSlug ??
        window.sessionStorage.getItem("v4-strip-slug");
      if (rememberedSlug) {
        const idx = projects.findIndex((p) => p.slug === rememberedSlug);
        if (idx >= 0) startIndex = idx;
      }
    } catch {
      // Ignore storage access restrictions.
    }

    const mqReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqPhone = window.matchMedia("(max-width: 767px), (pointer: coarse)");

    const updateTierFallback = () => {
      const tier = dotsRuntime.tier;
      const fallback = tier === "2d" || (tier === "low" && !mqPhone.matches);
      setUseDomFallback(fallback);
      v4Signal.strip.useDomFallback = fallback;
      setReducedMotion(mqReduced.matches);
      v4Signal.strip.reducedMotion = mqReduced.matches;
    };
    updateTierFallback();

    // Pause Lenis smooth scrolling on /projects so vertical wheel/swipe drives the strip horizontally.
    const releaseLenis = holdSmoothScroll();
    document.documentElement.setAttribute("data-v4-strip", "");

    const initialStride =
      v4Signal.strip.stride || (window.innerWidth < 768 ? 3.8 : 8.6);
    v4Signal.strip.active = true;
    v4Signal.strip.expanding = false;
    v4Signal.strip.expandIndex = -1;
    v4Signal.strip.expandProgress = 0;
    v4Signal.strip.hoverIndex = -1;
    v4Signal.strip.focusIndex = -1;
    v4Signal.strip.scrollOffset = startIndex * initialStride;
    v4Signal.strip.targetOffset = startIndex * initialStride;
    v4Signal.strip.velocity = 0;
    v4Signal.strip.activeIndex = startIndex;
    setMobileActiveIdx(startIndex);
    setDomActiveIdx(startIndex);

    mqReduced.addEventListener("change", updateTierFallback);
    window.addEventListener("resize", updateTierFallback);
    const tierPoll = window.setInterval(updateTierFallback, 500);

    return () => {
      releaseLenis();
      document.documentElement.removeAttribute("data-v4-strip");
      v4Signal.strip.active = false;
      v4Signal.strip.expanding = false;
      v4Signal.strip.hoverIndex = -1;
      v4Signal.strip.focusIndex = -1;
      window.clearTimeout(expandTimerRef.current);
      if (expandRafRef.current) cancelAnimationFrame(expandRafRef.current);
      mqReduced.removeEventListener("change", updateTierFallback);
      window.removeEventListener("resize", updateTierFallback);
      window.clearInterval(tierPoll);
    };
  }, []);

  const openProject = useCallback(
    (index: number) => {
      const project = projects[index];
      if (!project || v4Signal.strip.expanding) return;

      try {
        window.sessionStorage.setItem("v4-strip-slug", project.slug);
      } catch {
        // Ignore storage access errors.
      }
      v4Signal.strip.lastSlug = project.slug;

      if (useDomFallback || v4Signal.strip.reducedMotion) {
        playTick();
        navigateWithTransition(`/projects/${project.slug}`);
        return;
      }

      // Center clicked panel cleanly and un-bend flat to fill the viewport.
      const stride = v4Signal.strip.stride || 8.6;
      const span = TOTAL * stride;
      const halfSpan = span * 0.5;
      const cur = v4Signal.strip.scrollOffset;
      const delta =
        ((((index * stride - cur) % span) + span + halfSpan) % span) - halfSpan;
      v4Signal.strip.targetOffset = cur + delta;
      v4Signal.strip.expanding = true;
      v4Signal.strip.expandIndex = index;
      v4Signal.strip.expandProgress = 0;
      setExpandingSlug(project.slug);
      playWhoosh(true);

      const start = performance.now();
      const expandMs = 420;
      const step = (now: number) => {
        const raw = Math.min(1, (now - start) / expandMs);
        // Cubic ease out
        v4Signal.strip.expandProgress = 1 - Math.pow(1 - raw, 3);
        if (raw < 1) {
          expandRafRef.current = requestAnimationFrame(step);
        }
      };
      expandRafRef.current = requestAnimationFrame(step);

      expandTimerRef.current = window.setTimeout(() => {
        navigateWithTransition(`/projects/${project.slug}`);
      }, 320);
    },
    [useDomFallback],
  );

  const snapToIndex = useCallback((index: number) => {
    const stride = v4Signal.strip.stride || 8.6;
    const span = TOTAL * stride;
    const halfSpan = span * 0.5;
    const cur = v4Signal.strip.scrollOffset;
    const delta =
      ((((index * stride - cur) % span) + span + halfSpan) % span) - halfSpan;
    v4Signal.strip.targetOffset = cur + delta;
    playTick();
  }, []);

  // Main WebGL strip physics, wheel/drag/touch inertia, snapping, & pill lag loop.
  useEffect(() => {
    if (useDomFallback) return;
    const stage = stageRef.current;
    if (!stage) return;

    let dragging = false;
    let movedPx = 0;
    let lastClientX = 0;
    let lastWheelAt = 0;
    let pillX = -200;
    let pillY = -200;
    let pillVisible = false;
    let lastShownIdx = -1;
    let prevTime = performance.now();
    let frame = 0;

    const getWorldPerPx = () => {
      const isPhone = window.innerWidth < 768;
      const stride = v4Signal.strip.stride || (isPhone ? 3.8 : 8.6);
      const pxPerPanel = isPhone
        ? window.innerWidth * 0.88
        : Math.min(window.innerWidth * 0.52, 740);
      return stride / Math.max(180, pxPerPanel);
    };

    const onWheel = (event: WheelEvent) => {
      if (v4Signal.strip.expanding) return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      event.preventDefault();
      const deltaPx =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      const worldDelta = deltaPx * getWorldPerPx() * 1.1;
      v4Signal.strip.targetOffset += worldDelta;
      v4Signal.strip.velocity = Math.max(
        -24,
        Math.min(24, v4Signal.strip.velocity + worldDelta * 3.8),
      );
      lastWheelAt = performance.now();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (v4Signal.strip.expanding || event.button !== 0) return;
      if ((event.target as Element | null)?.closest("a, button")) return;
      dragging = true;
      movedPx = 0;
      lastClientX = event.clientX;
      lastWheelAt = performance.now();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (dragging) {
        const dx = event.clientX - lastClientX;
        lastClientX = event.clientX;
        movedPx += Math.abs(dx);
        const worldDelta = -dx * getWorldPerPx() * 1.25;
        v4Signal.strip.targetOffset += worldDelta;
        v4Signal.strip.velocity = Math.max(-24, Math.min(24, worldDelta * 18));
        lastWheelAt = performance.now();
      }
      if (event.pointerType === "mouse") {
        // Track target for pill cursor
        stage.dataset.ptrX = String(event.clientX);
        stage.dataset.ptrY = String(event.clientY);
      }
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      lastWheelAt = performance.now();
      if (movedPx < 8 && v4Signal.strip.hoverIndex >= 0) {
        openProject(v4Signal.strip.hoverIndex);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      ) {
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const stride = v4Signal.strip.stride || 8.6;
      const step = event.key === "ArrowRight" ? stride : -stride;
      v4Signal.strip.targetOffset =
        Math.round((v4Signal.strip.targetOffset + step) / stride) * stride;
      lastWheelAt = performance.now();
      playTick();
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("keydown", onKeyDown);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const s = v4Signal.strip;
      const stride = s.stride || 8.6;
      const span = TOTAL * stride;

      // Soft snap to nearest panel after scrolling stops.
      if (
        !dragging &&
        !s.expanding &&
        now - lastWheelAt > 180 &&
        Math.abs(s.targetOffset - s.scrollOffset) < 0.14 &&
        Math.abs(s.velocity) < 1.2
      ) {
        s.targetOffset = Math.round(s.targetOffset / stride) * stride;
      }

      const prevOff = s.scrollOffset;
      const lerpK = s.reducedMotion ? 1 : 1 - Math.exp(-dt * 11);
      s.scrollOffset += (s.targetOffset - s.scrollOffset) * lerpK;

      if (s.reducedMotion) {
        s.velocity = 0;
      } else {
        const instantVel = (s.scrollOffset - prevOff) / Math.max(0.001, dt);
        s.velocity += (instantVel - s.velocity) * (1 - Math.exp(-dt * 9));
      }

      const curIdx = wrapIndex(Math.round(s.scrollOffset / stride));
      if (curIdx !== lastShownIdx) {
        lastShownIdx = curIdx;
        if (indexElRef.current) {
          indexElRef.current.textContent = `${pad(curIdx + 1)} / ${pad(TOTAL)}`;
        }
        setMobileActiveIdx(curIdx);
        if (railRef.current) {
          const items =
            railRef.current.querySelectorAll<HTMLElement>("[data-idx]");
          items.forEach((item) => {
            const i = Number(item.dataset.idx);
            item.dataset.active = i === curIdx ? "1" : "0";
          });
        }
      }

      if (progressBarRef.current) {
        const norm =
          (((s.scrollOffset % span) + span) % span) / Math.max(0.001, span);
        const pct = (norm + 1 / TOTAL) % 1 || norm;
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.06, Math.min(1, pct + 0.04))})`;
      }

      // Sync cursor pill state smoothly without React re-renders.
      const hoverIdx = s.hoverIndex;
      if (hoverIdx !== hoveredIdxRef.current) {
        hoveredIdxRef.current = hoverIdx;
        setHoveredIdx(hoverIdx);
      }

      const pill = cursorPillRef.current;
      const pillText = cursorPillTextRef.current;
      if (pill && pillText) {
        const isPhone = window.innerWidth < 768;
        const activeTargetIdx =
          !isPhone && hoverIdx >= 0 ? hoverIdx : s.focusIndex;
        if (!s.expanding && activeTargetIdx >= 0 && !isPhone) {
          const proj = projects[activeTargetIdx];
          if (proj) {
            const wantText = `${proj.title} — ${proj.origin?.label ?? proj.role}`;
            if (pillText.textContent !== wantText) {
              pillText.textContent = wantText;
            }
            const targetX =
              s.focusIndex >= 0 && hoverIdx < 0
                ? window.innerWidth * 0.5
                : Number(stage.dataset.ptrX ?? window.innerWidth * 0.5);
            const targetY =
              s.focusIndex >= 0 && hoverIdx < 0
                ? window.innerHeight * 0.74
                : Number(stage.dataset.ptrY ?? window.innerHeight * 0.5) + 26;
            if (!pillVisible) {
              pillX = targetX;
              pillY = targetY;
              pillVisible = true;
            } else {
              const pk = s.reducedMotion ? 1 : 1 - Math.exp(-dt * 14);
              pillX += (targetX - pillX) * pk;
              pillY += (targetY - pillY) * pk;
            }
            pill.style.transform = `translate3d(${pillX}px, ${pillY}px, 0) translate(-50%, 0)`;
            pill.dataset.visible = "1";
          }
        } else {
          pillVisible = false;
          delete pill.dataset.visible;
        }
      }

      frame = requestAnimationFrame(tick);
    };
    const hoveredIdxRef = { current: -1 };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [useDomFallback, openProject]);

  // DOM 2D / low-tier CSS perspective scroll-snap handler.
  useEffect(() => {
    if (!useDomFallback) return;
    const row = domRowRef.current;
    if (!row) return;

    const updateCards = () => {
      const center = row.scrollLeft + row.clientWidth * 0.5;
      const cards = row.querySelectorAll<HTMLElement>(".v4-strip-fb-card");
      let bestIdx = 0;
      let bestDist = Infinity;
      cards.forEach((card, i) => {
        const cardCenter = card.offsetLeft + card.offsetWidth * 0.5;
        const rel = (cardCenter - center) / Math.max(1, row.clientWidth * 0.5);
        const rotY = Math.max(-24, Math.min(24, rel * -16));
        const tz = -Math.abs(rel) * 60;
        card.style.transform = `perspective(1000px) rotateY(${rotY}deg) translateZ(${tz}px)`;
        const d = Math.abs(cardCenter - center);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      });
      setDomActiveIdx(bestIdx);
      if (indexElRef.current) {
        indexElRef.current.textContent = `${pad(bestIdx + 1)} / ${pad(TOTAL)}`;
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.12, (bestIdx + 1) / TOTAL)})`;
      }
    };

    const startCard =
      row.querySelectorAll<HTMLElement>(".v4-strip-fb-card")[domActiveIdx];
    if (startCard) {
      row.scrollLeft =
        startCard.offsetLeft - (row.clientWidth - startCard.offsetWidth) * 0.5;
    }
    updateCards();
    row.addEventListener("scroll", updateCards, { passive: true });
    window.addEventListener("resize", updateCards, { passive: true });
    return () => {
      row.removeEventListener("scroll", updateCards);
      window.removeEventListener("resize", updateCards);
    };
  }, [useDomFallback, domActiveIdx]);

  const activeCaptionIndex = useDomFallback ? domActiveIdx : mobileActiveIdx;
  const activeProject = projects[activeCaptionIndex] ?? projects[0];

  return (
    <section
      ref={stageRef}
      id="projects"
      className="v4-strip-stage"
      data-section="projects"
      data-hovering={hoveredIdx >= 0 ? "1" : undefined}
      data-expanding={expandingSlug ? "1" : undefined}
      aria-labelledby="projects-title"
      tabIndex={-1}
    >
      {/* Top-left quiet intro paragraph built strictly from site.ts */}
      <div className="v4-strip-top">
        <p className="v4-strip-intro">
          {site.tagline} {TOTAL} shipped builds.
        </p>

        {/* Top-center discrete focusable project links + ruler ticks */}
        <nav className="v4-strip-nav" aria-label="All projects">
          <ul ref={railRef} className="v4-strip-rail">
            {projects.map((project, i) => (
              <li
                key={project.slug}
                data-idx={i}
                data-active={i === activeCaptionIndex ? "1" : "0"}
              >
                <TransitionLink
                  href={`/projects/${project.slug}`}
                  className="v4-strip-tick"
                  aria-label={`${pad(i + 1)} ${project.title} (${project.year})`}
                  onFocus={() => {
                    setFocusedIdx(i);
                    v4Signal.strip.focusIndex = i;
                    snapToIndex(i);
                  }}
                  onBlur={() => {
                    setFocusedIdx(-1);
                    v4Signal.strip.focusIndex = -1;
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    openProject(i);
                  }}
                >
                  <span className="v4-sr">{project.title}</span>
                  <span className="v4-strip-tick-bar" aria-hidden="true" />
                </TransitionLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Center canvas interaction target OR CSS perspective DOM fallback */}
      {useDomFallback ? (
        <div
          ref={domRowRef}
          className="v4-strip-fb-row"
          role="region"
          aria-label="Projects strip"
        >
          {projects.map((project, i) => {
            const img = project.previewImage ?? project.coverImage;
            return (
              <TransitionLink
                key={project.slug}
                href={`/projects/${project.slug}`}
                className="v4-strip-fb-card"
                data-active={i === domActiveIdx ? "1" : "0"}
                aria-label={`${project.title} — ${project.role}`}
              >
                <div className="v4-strip-fb-media">
                  {img ? (
                    <Image
                      src={img}
                      alt={project.coverAlt ?? project.title}
                      fill
                      sizes="(max-width: 767px) 78vw, 44vw"
                    />
                  ) : (
                    <FallbackPoster project={project} index={i} />
                  )}
                </div>
                <div className="v4-strip-fb-label">
                  <span className="v4-label">
                    {pad(i + 1)} · {project.year}
                  </span>
                  <strong>{project.title}</strong>
                </div>
              </TransitionLink>
            );
          })}
        </div>
      ) : (
        <div
          className="v4-strip-hitplane"
          role="region"
          aria-label="Interactive curved projects strip. Drag, wheel, or use arrow keys to explore."
        >
          {/* Floating hover / focus red pill label */}
          <div
            ref={cursorPillRef}
            className="v4-strip-pill"
            role="status"
            aria-live="polite"
          >
            <span ref={cursorPillTextRef} />
          </div>
        </div>
      )}

      {/* Bottom block: mobile caption + index readout + adjacent links + giant title */}
      <div className="v4-strip-footer">
        <div className="v4-strip-mobile-caption">
          <TransitionLink
            href={`/projects/${activeProject.slug}`}
            className="v4-strip-mobile-pill"
            onClick={(event) => {
              if (!useDomFallback) {
                event.preventDefault();
                openProject(activeCaptionIndex);
              }
            }}
          >
            <span className="v4-strip-mobile-dot" aria-hidden="true" />
            <span>{activeProject.title}</span>
            <span aria-hidden="true">→</span>
          </TransitionLink>
          <p className="v4-label">
            {activeProject.origin?.label ?? "PROJECT"} · {activeProject.year}
          </p>
        </div>

        <div className="v4-strip-bottom">
          <div className="v4-strip-meta">
            <div className="v4-strip-readout">
              <span ref={indexElRef} className="v4-strip-index">
                {pad(activeCaptionIndex + 1)} / {pad(TOTAL)}
              </span>
              <span className="v4-label">
                {reducedMotion
                  ? "Arrow keys or drag"
                  : "Scroll or drag · Click panel"}
              </span>
            </div>
            <div className="v4-strip-adjacent">
              <TransitionLink href="/" className="v4-label" data-cursor="Prev">
                ← Me
              </TransitionLink>
              <TransitionLink
                href="/certificates"
                className="v4-label"
                data-cursor="Next"
              >
                Next: Certificates →
              </TransitionLink>
            </div>
          </div>

          <h1 id="projects-title" className="v4-strip-title">
            Selected <em>work</em>
          </h1>
        </div>
      </div>

      {/* Thin progress line along the very bottom */}
      <div className="v4-strip-progress" aria-hidden="true">
        <span ref={progressBarRef} />
      </div>

      {/* Subtle sr status readout on focus */}
      {focusedIdx >= 0 && projects[focusedIdx] && (
        <p className="v4-sr" aria-live="polite">
          Focused project {focusedIdx + 1} of {TOTAL}:{" "}
          {projects[focusedIdx].title}
        </p>
      )}
    </section>
  );
}
