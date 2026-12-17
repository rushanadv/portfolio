"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { site } from "@/content/site";
import { dotsRuntime } from "@/lib/dots/config";
import { useFormation } from "@/lib/dots/useFormation";
import { holdSmoothScroll, onScrollFrame } from "@/lib/lenis";
import { bindStripInput } from "@/lib/v4/pageScroll";
import {
  advanceStripSpring,
  centeredStripOffset,
  clampStripOffset,
  releasedStripOffset,
  stripMotion,
} from "@/lib/v4/stripMotion";
import {
  getProjectMedia,
  showcaseProjects as projects,
} from "@/lib/v4/projectMedia";
import { playTick, playWhoosh } from "@/lib/v4/sound";
import { v4Signal } from "@/lib/v4/store";
import { navigateWithTransition } from "./PageTransition";
import { TransitionLink } from "./TransitionLink";
import { ProjectPoster } from "./work/ProjectPoster";

const TOTAL = projects.length;
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Curved cylinder showcase for `/projects`.
 * Drives WebGL curved shader panels inside StageCanvas on desktop/mobile WebGL,
 * and falls back cleanly to a CSS perspective + rotateY scroll-snap strip on 2D/low desktop.
 */
export function ProjectsShowcase() {
  useFormation("field");
  const router = useRouter();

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
  const entry = useRef<"first" | "last" | null | undefined>(undefined);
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

    if (entry.current === undefined) {
      entry.current = v4Signal.strip.enterAt;
      v4Signal.strip.enterAt = null;
    }
    if (entry.current) startIndex = entry.current === "last" ? TOTAL - 1 : 0;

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

      router.prefetch(`/projects/${project.slug}`);

      // Center the panel and complete the expansion before replacing the route.
      const stride = v4Signal.strip.stride || 8.6;
      v4Signal.strip.targetOffset = index * stride;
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
        } else {
          expandRafRef.current = 0;
          expandTimerRef.current = window.setTimeout(() => {
            navigateWithTransition(`/projects/${project.slug}`, () => {
              v4Signal.strip.expanding = false;
              v4Signal.strip.expandProgress = 0;
              setExpandingSlug(null);
            });
          }, 32);
        }
      };
      expandRafRef.current = requestAnimationFrame(step);
    },
    [router, useDomFallback],
  );

  const snapToIndex = useCallback((index: number) => {
    const stride = v4Signal.strip.stride || 8.6;
    v4Signal.strip.targetOffset = index * stride;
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
    let lastInputAt = 0;
    let snapping = false;
    let touchDragging = false;
    let dragVelocity = 0;
    let pillX = -200;
    let pillY = -200;
    let pillVisible = false;
    let lastShownIdx = -1;
    let prevTime = performance.now();

    const coarse = matchMedia("(pointer: coarse)");
    const getWorldPerPx = () => {
      const isPhone = window.innerWidth < 768 || coarse.matches;
      const stride = v4Signal.strip.stride || (isPhone ? 3.8 : 8.6);
      const pxPerPanel = isPhone
        ? window.innerWidth * 0.88
        : Math.min(window.innerWidth * 0.52, 740);
      return stride / Math.max(180, pxPerPanel);
    };

    const glide = (delta: number, now: number) => {
      const strip = v4Signal.strip;
      const next = clampStripOffset(
        strip.scrollOffset + delta,
        strip.stride,
        TOTAL,
      );
      const dt = Math.max(12, now - lastInputAt) / 1000;
      const speed = (next - strip.scrollOffset) / dt;
      dragVelocity += (speed - dragVelocity) * 0.58;
      strip.scrollOffset = next;
      strip.targetOffset = next;
      strip.velocity = dragVelocity;
      lastInputAt = now;
    };

    const finishDrag = (cancelled: boolean) => {
      const strip = v4Signal.strip;
      const velocity =
        cancelled ||
        performance.now() - lastInputAt > 100 ||
        strip.reducedMotion
          ? 0
          : dragVelocity;
      strip.targetOffset = releasedStripOffset(
        strip.scrollOffset,
        velocity,
        strip.stride,
        TOTAL,
      );
      strip.velocity = velocity * 0.38;
      snapping = true;
      dragVelocity = 0;
    };

    const moveStrip = (
      deltaPx: number,
      vertical: boolean,
      key: boolean,
      touch = false,
    ) => {
      const strip = v4Signal.strip;
      if (strip.expanding) return true;
      const stride = strip.stride || 8.6;
      const end = deltaPx > 0 ? (TOTAL - 1) * stride : 0;
      if (
        vertical &&
        !touchDragging &&
        Math.abs(strip.targetOffset - end) < 0.01 &&
        Math.abs(strip.scrollOffset - end) < stride * 0.035
      )
        return false;

      const now = performance.now();
      const delta = deltaPx * getWorldPerPx();
      if (touch) {
        if (!touchDragging) {
          lastInputAt = now - 16;
          dragVelocity = 0;
        }
        touchDragging = true;
        glide(delta, now);
        return true;
      }
      strip.targetOffset = clampStripOffset(
        key
          ? (Math.round(strip.targetOffset / stride) + Math.sign(deltaPx)) *
              stride
          : strip.targetOffset + delta * 1.08,
        stride,
        TOTAL,
      );
      lastInputAt = now;
      snapping = key;
      return true;
    };
    const unbindInput = bindStripInput({
      move: moveStrip,
      release(cancelled) {
        if (!touchDragging) return;
        touchDragging = false;
        finishDrag(cancelled);
      },
    });

    const onPointerDown = (event: PointerEvent) => {
      if (
        v4Signal.strip.expanding ||
        event.button !== 0 ||
        event.pointerType === "touch"
      )
        return;
      if ((event.target as Element | null)?.closest("a, button")) return;
      dragging = true;
      movedPx = 0;
      lastClientX = event.clientX;
      lastInputAt = performance.now();
      dragVelocity = 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (dragging) {
        const dx = event.clientX - lastClientX;
        lastClientX = event.clientX;
        movedPx += Math.abs(dx);
        glide(-dx * getWorldPerPx(), performance.now());
      }
      if (event.pointerType === "mouse") {
        // Track target for pill cursor
        stage.dataset.ptrX = String(event.clientX);
        stage.dataset.ptrY = String(event.clientY);
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!dragging || event.pointerType === "touch") return;
      dragging = false;
      const cancelled = event.type === "pointercancel";
      if (!cancelled && movedPx < 8 && v4Signal.strip.hoverIndex >= 0) {
        openProject(v4Signal.strip.hoverIndex);
      } else {
        finishDrag(cancelled);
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
      moveStrip(event.key === "ArrowRight" ? 105 : -105, false, true);
      playTick();
    };

    const onBlur = () => {
      if (!dragging) return;
      dragging = false;
      finishDrag(true);
    };

    stage.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("keydown", onKeyDown);

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const s = v4Signal.strip;
      const stride = s.stride || 8.6;

      if (!dragging && !touchDragging) {
        if (
          !s.expanding &&
          !snapping &&
          now - lastInputAt > stripMotion.snapDelayMs
        ) {
          s.targetOffset = centeredStripOffset(s.targetOffset, stride, TOTAL);
          snapping = true;
        }
        if (s.reducedMotion) {
          s.scrollOffset = s.targetOffset;
          s.velocity = 0;
        } else {
          advanceStripSpring(s, dt, stride, TOTAL, snapping || s.expanding);
        }
      } else if (now - lastInputAt > 65) {
        s.velocity *= Math.exp(-dt * 19);
      }

      const moving =
        Math.abs(s.targetOffset - s.scrollOffset) > 0 ||
        Math.abs(s.velocity) > stride * stripMotion.settleSpeed ||
        dragging ||
        touchDragging;
      if (stage.dataset.stripMoving !== (moving ? "1" : "0")) {
        stage.dataset.stripMoving = moving ? "1" : "0";
      }

      const curIdx = Math.round(
        clampStripOffset(s.scrollOffset, stride, TOTAL) / stride,
      );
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
        const pct = (s.scrollOffset / stride + 1) / TOTAL;
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.06, Math.min(1, pct))})`;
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
    };
    const hoveredIdxRef = { current: -1 };
    const stopTick = onScrollFrame(() => tick(performance.now()));

    return () => {
      stopTick();
      unbindInput();
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", onBlur);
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
      v4Signal.strip.activeIndex = bestIdx;
      setDomActiveIdx(bestIdx);
      if (indexElRef.current) {
        indexElRef.current.textContent = `${pad(bestIdx + 1)} / ${pad(TOTAL)}`;
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.12, (bestIdx + 1) / TOTAL)})`;
      }
    };

    const moveTo = (index: number) => {
      const card =
        row.querySelectorAll<HTMLElement>(".v4-strip-fb-card")[index];
      if (card)
        row.scrollLeft =
          card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2;
    };

    moveTo(v4Signal.strip.activeIndex);
    updateCards();
    let snapTimer = 0;
    const unbindInput = bindStripInput({
      move(delta, vertical, key) {
        if (!vertical) return false;
        const max = row.scrollWidth - row.clientWidth;
        const end = delta > 0 ? max : 0;
        if (Math.abs(row.scrollLeft - end) <= 4) return false;
        window.clearTimeout(snapTimer);
        row.style.scrollSnapType = "none";
        if (key)
          moveTo(
            Math.max(
              0,
              Math.min(
                TOTAL - 1,
                v4Signal.strip.activeIndex + Math.sign(delta),
              ),
            ),
          );
        else row.scrollLeft += delta;
        updateCards();
        snapTimer = window.setTimeout(() => {
          moveTo(v4Signal.strip.activeIndex);
          row.style.removeProperty("scroll-snap-type");
        }, 165);
        return true;
      },
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      )
        return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      moveTo(
        Math.max(
          0,
          Math.min(
            TOTAL - 1,
            v4Signal.strip.activeIndex + (event.key === "ArrowLeft" ? -1 : 1),
          ),
        ),
      );
    };
    row.addEventListener("scroll", updateCards, { passive: true });
    window.addEventListener("resize", updateCards);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      unbindInput();
      window.clearTimeout(snapTimer);
      row.style.removeProperty("scroll-snap-type");
      row.removeEventListener("scroll", updateCards);
      window.removeEventListener("resize", updateCards);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [useDomFallback]);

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
      data-dom-strip={useDomFallback ? "" : undefined}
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
            const media = getProjectMedia(project);
            return (
              <TransitionLink
                key={project.slug}
                href={`/projects/${project.slug}`}
                className="v4-strip-fb-card"
                data-active={i === domActiveIdx ? "1" : "0"}
                aria-label={`${project.title} — ${project.role}`}
              >
                <div className="v4-strip-fb-media">
                  {media ? (
                    <Image
                      src={media.src}
                      alt={media.alt}
                      fill
                      sizes="(max-width: 767px) 78vw, 44vw"
                    />
                  ) : (
                    <ProjectPoster project={project} index={i} total={TOTAL} />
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
          </div>
        </div>
      </div>

      <h1 id="projects-title" className="v4-strip-title">
        Selected work
      </h1>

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
