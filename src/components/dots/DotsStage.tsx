"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Group, type PerspectiveCamera } from "three";
import { site } from "@/content/site";
import {
  attachDotsController,
  emitDotsEvent,
  exposeDotsGlobal,
  type DotsMorphOptions,
} from "@/lib/dots/api";
import {
  dotsConfig,
  dotsRuntime,
  type CertsDotsMode,
  type PortraitSampleMode,
  type ToneMode,
  type WorkDotsMode,
} from "@/lib/dots/config";
import { DotsEmission } from "@/lib/dots/DotsEmission";
import { DotsPoints } from "@/lib/dots/DotsPoints";
import { DotsSlabs } from "@/lib/dots/DotsSlabs";
import {
  DotsSim,
  type SimAnchor,
  type SimStepParams,
} from "@/lib/dots/DotsSim";
import {
  clearFormationCache,
  getCachedFormation,
  hasFormation,
  listFormations,
  resolveFormation,
  resolveTextFormation,
  type ResolvedFormation,
} from "@/lib/dots/formations";
import {
  ensureSiteFormations,
  preloadSiteFormations,
} from "@/lib/dots/siteFormations";
import { DOTS_TIERS, type DotsTier } from "@/lib/dots/tiers";
import { registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { useV4, v4Signal, v4Sections } from "@/lib/v4/store";
import {
  elementToWorldInto,
  getStageBox,
  invalidateStageBoxes,
  stageState,
  type WorldBox,
} from "@/components/v4/stage/stageState";

import { applyCameraRig, ringEnvelope } from "@/components/v4/stage/cameraRig";

const HOLD_ATTRACT_MS = 180;

interface AnchorEntry {
  baseId: string;
  imageId: string;
  el: HTMLElement;
  triggerEl: HTMLElement;
  endTriggerEl: HTMLElement;
}

interface ChapterRange {
  id: number;
  start: number;
  end: number;
  variant: number;
}

interface PairTrigger {
  a: AnchorEntry;
  b: AnchorEntry;
  st: ScrollTrigger;
}

function clientToWorldInto(
  clientX: number,
  clientY: number,
  out: { x: number; y: number },
) {
  const ndcX = (clientX / Math.max(1, innerWidth)) * 2 - 1;
  const ndcY = -(clientY / Math.max(1, innerHeight)) * 2 + 1;
  out.x = ndcX * stageState.view.x * 0.5;
  out.y = ndcY * stageState.view.y * 0.5;
}

/** Fit a formation's natural aspect ratio inside an anchor box on screen (zero alloc). */
function fitAnchorBoxInto(
  el: HTMLElement,
  aspect: number,
  fallback: SimAnchor,
  tempBox: WorldBox,
  out: SimAnchor,
) {
  elementToWorldInto(el, tempBox);
  if (tempBox.width <= 0.01 || tempBox.height <= 0.01) {
    out.x = fallback.x;
    out.y = fallback.y;
    out.width = fallback.width;
    out.height = fallback.height;
    return;
  }
  const boxAspect = tempBox.width / tempBox.height;
  let width = tempBox.width;
  let height = tempBox.height;
  if (boxAspect > aspect) {
    width = tempBox.height * aspect;
  } else {
    height = tempBox.width / Math.max(0.05, aspect);
  }
  // Park the last object beside long sections instead of letting it disappear
  // beyond the viewport. Keep the project disc on its exact physical anchor.
  const edge = stageState.view.y * 0.34;
  const excess = Math.max(0, Math.abs(tempBox.y) - edge);
  const park =
    el.dataset.dots === "spotlight"
      ? 0
      : Math.min(1, excess / Math.max(0.1, stageState.view.y * 0.6));
  const capY = edge - park * stageState.view.y * 0.1;
  out.x =
    tempBox.x + park * stageState.view.x * (innerWidth < 768 ? 0.22 : 0.07);
  out.y =
    el.dataset.dots === "spotlight"
      ? tempBox.y
      : Math.sign(tempBox.y) * Math.min(Math.abs(tempBox.y), capY);
  out.width = width * (1 - park * 0.46);
  out.height = height * (1 - park * 0.46);
}

function fitCenterFallbackInto(aspect: number, out: SimAnchor) {
  const maxDim = Math.min(stageState.view.x * 0.56, stageState.view.y * 0.56);
  out.x = 0;
  out.y = 0;
  if (aspect >= 1) {
    out.width = maxDim;
    out.height = maxDim / Math.max(0.05, aspect);
  } else {
    out.width = maxDim * aspect;
    out.height = maxDim;
  }
}

function resolveEffectiveId(
  anchor: AnchorEntry,
  workMode: WorkDotsMode,
  certsMode: CertsDotsMode,
): string {
  if (anchor.baseId === "spotlight") {
    const raw = v4Signal.spotlight.formationId;
    const slug = raw.startsWith("project-image:")
      ? raw.slice("project-image:".length)
      : raw.startsWith("project:")
        ? raw.slice("project:".length)
        : raw;
    if (workMode === "image" && hasFormation(`project-image:${slug}`)) {
      return `project-image:${slug}`;
    }
    if (workMode === "text" && hasFormation(`project:${slug}`)) {
      return `project:${slug}`;
    }
    return raw;
  }
  if (anchor.baseId === "certificates" && certsMode === "count") {
    return "certificates-count";
  }
  return workMode === "image" ? anchor.imageId : anchor.baseId;
}

export function DotsStage({
  tier,
  onFallback2d,
}: {
  tier: DotsTier;
  onFallback2d: () => void;
}) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const scene = useThree((state) => state.scene);
  const intro = useV4((state) => state.intro);

  const engineRef = useRef<{
    sim: DotsSim;
    points: DotsPoints;
    slabs: DotsSlabs;
    tierSpec: (typeof DOTS_TIERS)[DotsTier];
    portrait: ResolvedFormation;
    emission?: DotsEmission;
  } | null>(null);

  const station = useMemo(() => new Group(), []);
  const pairsRef = useRef<PairTrigger[]>([]);
  const chapterRanges = useRef<ChapterRange[]>([]);
  const anchorsRef = useRef<AnchorEntry[]>([]);
  const bodyBlocksRef = useRef<HTMLElement[]>([]);
  const fallbackRef = useRef(onFallback2d);
  fallbackRef.current = onFallback2d;

  const stateRef = useRef({
    time: 0,
    reveal: 0,
    tiltX: 0,
    tiltY: 0,
    deviceTiltX: 0,
    deviceTiltY: 0,
    tone: 0,
    opacity: 1,
    prevPointerX: 0,
    prevPointerY: 0,
    pointerVx: 0,
    pointerVy: 0,
    hasPrevPointer: false,
    followX: 0,
    followY: 0,
    followReady: false,
    isDown: false,
    downAt: 0,
    downClientX: 0,
    downClientY: 0,
    attractActive: false,
    debugAttract: false,
    imperativeAttract: false,
    imperativeAttractPos: { x: 0, y: 0 },
    attractBlend: 0,
    glMarked: false,
    reducedMotion: false,
    lastAnchorA: { x: 0, y: 0, width: 6, height: 6 } as SimAnchor,
    lastAnchorB: { x: 0, y: 0, width: 6, height: 6 } as SimAnchor,
    boxA: { x: 0, y: 0, width: 6, height: 6 } as SimAnchor,
    boxB: { x: 0, y: 0, width: 6, height: 6 } as SimAnchor,
    tempBox: {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      onScreen: true,
    } as WorldBox,
    tempWorld: { x: 0, y: 0 },
    attractPos: { x: 0, y: 0 },
    simStepParams: {
      dt: 0.016,
      time: 0,
      anchorA: { x: 0, y: 0, width: 6, height: 6 },
      anchorB: { x: 0, y: 0, width: 6, height: 6 },
      tiltX: 0,
      tiltY: 0,
      pointerX: 0,
      pointerY: 0,
      pointerVx: 0,
      pointerVy: 0,
      pointerActive: false,
      pinMix: 0,
      pinSpan: 1,
      solidMix: 0,
      gridSettle: 0,
      shiftX: 0,
      shiftY: 0,
      ring: 0,
      attractX: 0,
      attractY: 0,
      attract: 0,
      scrollVel: 0,
      viewHeight: 10,
      morph: 0,
      lens: 0,
      txId: 0,
      txProgress: 0,
      txVariant: 0,
      txSimple: 0,
      txAnchorX: 0,
      txAnchorY: 0,
      reducedMotion: false,
    } as SimStepParams,
    pointsParams: {
      renderer: null as unknown as Parameters<
        DotsPoints["update"]
      >[0]["renderer"],
      camera: null as unknown as Parameters<DotsPoints["update"]>[0]["camera"],
      posTex: null as unknown as Parameters<DotsPoints["update"]>[0]["posTex"],
      velTex: null as unknown as Parameters<DotsPoints["update"]>[0]["velTex"],
      tier: DOTS_TIERS.high,
      morph: 0,
      reveal: 0,
      anchorWidth: 6,
      attractBlend: 0,
      boneMixA: 0.26,
      boneMixB: 0.26,
      tone: 0,
      spotCx: 0,
      spotCy: 0,
      spotRadius: 0,
      pointerX: 0,
      pointerY: 0,
      pointerActive: false,
      lens: 0,
      txId: 0,
      txProgress: 0,
      txSimple: 0,
      reducedMotion: false,
      opacity: 1,
    },
    lastFromId: "portrait",
    lastToId: "portrait",
    lastFormedId: "portrait",
    transient: new Map<string, ResolvedFormation>(),
    override: null as null | {
      fromId: string;
      toId: string;
      fromEl: HTMLElement | null;
      toEl: HTMLElement | null;
      startTime: number;
      duration: number;
      scrollYAtStart: number;
      holdUntil: number;
      done: boolean;
      resolve: () => void;
    },
  });

  // Initialize formations, GPGPU sim, Points renderer, and imperative API.
  useEffect(() => {
    let disposed = false;
    const tierSpec = DOTS_TIERS[tier];
    const s = stateRef.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => {
      s.reducedMotion = motion.matches;
      dotsRuntime.reducedMotion = motion.matches;
      if (motion.matches) {
        s.imperativeAttract = false;
        s.debugAttract = false;
        s.attractActive = false;
        s.isDown = false;
        dotsRuntime.attractHold = false;
      }
    };
    updateMotion();
    motion.addEventListener("change", updateMotion);
    s.glMarked = false;
    s.reveal = 0;
    s.followReady = false;

    dotsRuntime.tier = tier;
    dotsRuntime.count = tierSpec.count;
    dotsRuntime.reducedMotion = s.reducedMotion;

    const search = new URLSearchParams(window.location.search);
    const paramSample = search.get("sample");
    if (paramSample === "dark" || paramSample === "bright") {
      dotsConfig.sampleMode = paramSample;
    }
    const paramWork = search.get("workDots");
    if (paramWork === "auto" || paramWork === "image" || paramWork === "text") {
      dotsConfig.workMode = paramWork;
    }
    const paramCerts = search.get("certsDots");
    if (paramCerts === "cards" || paramCerts === "count") {
      dotsConfig.certsMode = paramCerts;
    }
    const paramTone = search.get("tone");
    if (paramTone === "auto" || paramTone === "dark" || paramTone === "light") {
      dotsConfig.toneMode = paramTone;
    }

    ensureSiteFormations();
    exposeDotsGlobal();
    clearFormationCache(tierSpec.size);

    void (async () => {
      try {
        const portrait = await resolveFormation("portrait", tierSpec.size);
        if (disposed) return;

        const heroEl = document.querySelector<HTMLElement>(
          '[data-dots="portrait"]',
        );
        const initialAnchor: SimAnchor = { x: 0, y: 0, width: 6, height: 6 };
        if (heroEl) {
          fitAnchorBoxInto(
            heroEl,
            portrait.aspect,
            initialAnchor,
            s.tempBox,
            initialAnchor,
          );
        }
        Object.assign(s.lastAnchorA, initialAnchor);
        Object.assign(s.lastAnchorB, initialAnchor);

        const sim = new DotsSim(
          tierSpec.size,
          gl,
          portrait.posData,
          initialAnchor,
          portrait.posTex,
          s.reducedMotion,
        );
        const points = new DotsPoints(
          tierSpec,
          gl,
          portrait.colTex,
          sim.impactA,
          sim.impactB,
        );
        const slabs = new DotsSlabs(tierSpec.size, portrait.colTex);
        station.add(points.mesh, slabs.mesh);
        scene.add(station, points.impact);

        engineRef.current = { sim, points, slabs, tierSpec, portrait };

        // Pre-warm remaining page formations off the critical render path.
        void preloadSiteFormations(tierSpec.size).catch(() => {});
        if (dotsConfig.workMode === "image") {
          for (const p of site.projects) {
            if (p.featured && p.coverImage) {
              void resolveFormation(`project-image:${p.slug}`, tierSpec.size);
            }
          }
        }

        const fireBurst = (x?: number, y?: number, strength?: number) => {
          const eng = engineRef.current;
          if (!eng || s.reducedMotion) return;
          if (x !== undefined && y !== undefined) {
            clientToWorldInto(x, y, s.tempWorld);
          } else {
            const t = dotsRuntime.morphT;
            s.tempWorld.x = s.boxA.x + (s.boxB.x - s.boxA.x) * t;
            s.tempWorld.y = s.boxA.y + (s.boxB.y - s.boxA.y) * t;
          }
          const power = strength ?? dotsConfig.shockStrength;
          eng.sim.triggerShockwave(s.tempWorld.x, s.tempWorld.y, power);
          emitDotsEvent("burst", {
            x: s.tempWorld.x,
            y: s.tempWorld.y,
            strength: power,
          });
        };

        let revision = 0;
        let pendingId: string | null = null;
        const findAnchor = (id: string) =>
          anchorsRef.current.find(
            (anchor) =>
              resolveEffectiveId(
                anchor,
                dotsConfig.workMode,
                dotsConfig.certsMode,
              ) === id,
          )?.el ?? null;
        const beginOverride = (id: string, opts?: DotsMorphOptions) => {
          const fromA = dotsRuntime.morphT < 0.5;
          const currentId = fromA ? s.lastFromId : s.lastToId;
          const currentAnchor = s.override
            ? fromA
              ? s.override.fromEl
              : s.override.toEl
            : findAnchor(currentId);
          const targetAnchor = s.transient.has(id)
            ? currentAnchor
            : findAnchor(id);
          if (s.override && !s.override.done) s.override.resolve();
          const startTime = performance.now();
          const duration = s.reducedMotion ? 260 : (opts?.duration ?? 1100);
          return new Promise<void>((resolve) => {
            s.override = {
              fromId: currentId,
              toId: id,
              fromEl: currentAnchor,
              toEl: targetAnchor,
              startTime,
              duration,
              scrollYAtStart: window.scrollY,
              holdUntil:
                opts?.holdMs === undefined
                  ? Infinity
                  : startTime + duration + opts.holdMs,
              done: false,
              resolve,
            };
          });
        };

        attachDotsController({
          listFormations,
          morphTo: async (id, opts) => {
            const request = ++revision;
            const originalY = window.scrollY;
            pendingId = id;
            try {
              await resolveFormation(id, tierSpec.size);
            } finally {
              if (request === revision) pendingId = null;
            }
            if (
              disposed ||
              request !== revision ||
              Math.abs(window.scrollY - originalY) > 24
            )
              return;
            return beginOverride(id, opts);
          },
          showText: async (rawText, opts) => {
            const text = Array.from(rawText.trim()).slice(0, 20).join("");
            if (!text || !s.glMarked) return;
            const request = ++revision;
            pendingId = null;
            const originalY = window.scrollY;
            const form = await resolveTextFormation(
              `text:${request}`,
              text,
              tierSpec.size,
            );
            if (
              disposed ||
              request !== revision ||
              Math.abs(window.scrollY - originalY) > 24
            ) {
              form.dispose();
              return;
            }
            s.transient.set(form.id, form);
            return beginOverride(form.id, { holdMs: 3000, ...opts });
          },
          resume: (id) => {
            if (id === undefined || pendingId === id) {
              revision++;
              pendingId = null;
            }
            if (id !== undefined && s.override?.toId !== id) return;
            if (s.override && !s.override.done) s.override.resolve();
            s.override = null;
          },
          emit: (character, x, y) => {
            const eng = engineRef.current;
            if (
              !eng ||
              !s.glMarked ||
              s.reducedMotion ||
              !character ||
              !Number.isFinite(x + y)
            )
              return;
            if (!eng.emission) {
              eng.emission = new DotsEmission();
              scene.add(eng.emission.mesh);
            }
            eng.emission.emit(Array.from(character)[0], x, y, s.time);
          },
          burst: fireBurst,
          attract: (x, y) => {
            if (s.reducedMotion) return;
            s.imperativeAttract = true;
            if (x !== undefined && y !== undefined) {
              clientToWorldInto(x, y, s.imperativeAttractPos);
            } else {
              s.imperativeAttractPos.x = s.lastAnchorA.x;
              s.imperativeAttractPos.y = s.lastAnchorA.y;
            }
            dotsRuntime.attractHold = true;
          },
          release: () => {
            s.imperativeAttract = false;
            s.debugAttract = false;
            dotsRuntime.attractHold = s.attractActive;
          },
          pulse: () => {
            fireBurst(undefined, undefined, dotsConfig.shockStrength * 0.55);
          },
          getState: () => ({
            from: dotsRuntime.fromId,
            to: dotsRuntime.toId,
            t: dotsRuntime.morphT,
          }),
        });

        dotsRuntime.debugBlast = () => fireBurst();
        dotsRuntime.debugToggleAttract = () => {
          s.debugAttract = !s.debugAttract;
          dotsRuntime.attractHold =
            s.attractActive || s.debugAttract || s.imperativeAttract;
          return s.debugAttract;
        };
        dotsRuntime.debugSetSampleMode = (mode: PortraitSampleMode) => {
          dotsConfig.sampleMode = mode;
          void resolveFormation("portrait", tierSpec.size)
            .then((next) => {
              if (disposed || !engineRef.current) return;
              engineRef.current.portrait = next;
            })
            .catch(() => {});
        };
        dotsRuntime.debugSetWorkMode = (mode: WorkDotsMode) => {
          dotsConfig.workMode = mode;
          if (mode === "image" || mode === "auto") {
            for (const p of site.projects) {
              if (p.featured && p.coverImage) {
                void resolveFormation(`project-image:${p.slug}`, tierSpec.size);
              }
            }
          }
        };
        dotsRuntime.debugSetCertsMode = (mode: CertsDotsMode) => {
          dotsConfig.certsMode = mode;
          if (mode === "count") {
            void resolveFormation("certificates-count", tierSpec.size);
          }
        };
        dotsRuntime.debugSetToneMode = (mode: ToneMode) => {
          dotsConfig.toneMode = mode;
        };
      } catch {
        if (!disposed) {
          document.documentElement.removeAttribute("data-v4-gl");
          useV4.getState().finishTask("scene");
          fallbackRef.current();
        }
      }
    })();

    return () => {
      disposed = true;
      motion.removeEventListener("change", updateMotion);
      attachDotsController(null);
      dotsRuntime.debugBlast = null;
      dotsRuntime.debugToggleAttract = null;
      dotsRuntime.debugSetSampleMode = null;
      dotsRuntime.debugSetWorkMode = null;
      dotsRuntime.debugSetCertsMode = null;
      dotsRuntime.debugSetToneMode = null;
      dotsRuntime.attractHold = false;
      dotsRuntime.slabCount = 0;
      if (s.override && !s.override.done) s.override.resolve();
      s.override = null;
      for (const form of s.transient.values()) form.dispose();
      s.transient.clear();
      const eng = engineRef.current;
      if (eng) {
        station.remove(eng.points.mesh, eng.slabs.mesh);
        scene.remove(station, eng.points.impact);
        eng.slabs.dispose();
        if (eng.emission) {
          scene.remove(eng.emission.mesh);
          eng.emission.dispose();
        }
        eng.points.dispose();
        eng.sim.dispose();
        engineRef.current = null;
      }
      clearFormationCache();
      document.documentElement.removeAttribute("data-v4-gl");
    };
  }, [tier, gl, scene, station]);

  // Declarative [data-dots] ScrollTrigger choreography + cached body copy regions.
  useEffect(() => {
    registerScrollTrigger();

    const buildAnchors = () => {
      pairsRef.current.forEach((p) => p.st.kill());
      pairsRef.current = [];

      const els = [...document.querySelectorAll<HTMLElement>("[data-dots]")];
      const entries: AnchorEntry[] = [];
      for (const el of els) {
        const baseId = el.getAttribute("data-dots");
        if (!baseId) continue;
        const trigSel = el.getAttribute("data-dots-trigger");
        const endTrigSel = el.getAttribute("data-dots-end-trigger");
        const triggerEl =
          (trigSel ? document.querySelector<HTMLElement>(trigSel) : null) ?? el;
        const endTriggerEl =
          (endTrigSel
            ? document.querySelector<HTMLElement>(endTrigSel)
            : null) ?? triggerEl;
        const imageId = baseId.startsWith("project:")
          ? `project-image:${baseId.slice("project:".length)}`
          : baseId;
        entries.push({
          baseId,
          imageId: hasFormation(imageId) ? imageId : baseId,
          el,
          triggerEl,
          endTriggerEl,
        });
      }
      anchorsRef.current = entries;

      for (let i = 0; i < entries.length - 1; i++) {
        const a = entries[i];
        const b = entries[i + 1];
        const st = ScrollTrigger.create({
          trigger: a.endTriggerEl,
          start: "center 50%",
          endTrigger: b.triggerEl,
          end: "center 50%",
          scrub: true,
        });
        pairsRef.current.push({ a, b, st });
      }

      bodyBlocksRef.current = [
        ...document.querySelectorAll<HTMLElement>(
          ".v4-hero-intro, .v4-about-body, .v4-card-summary, .v4-board-wrap, .v4-contact-grid, .v4-chapter-lead, .v4-certs-grid, .v4-robotics-list, .v4-oss-list, .v4-reel-more .v4-work-list",
        ),
      ];
      ScrollTrigger.refresh();
    };

    const syncChapterRanges = () => {
      invalidateStageBoxes();
      const ranges: ChapterRange[] = [];
      for (const track of document.querySelectorAll<HTMLElement>(
        "[data-transition]",
      )) {
        const id =
          v4Sections.findIndex(
            (section) => section === track.dataset.transition,
          ) + 1;
        const start = Number(track.dataset.txStartY);
        const end = Number(track.dataset.txEndY);
        if (id > 0 && end > start) {
          ranges.push({
            id,
            start,
            end,
            variant: Number(track.dataset.variant === "b"),
          });
        }
      }
      chapterRanges.current = ranges;
    };
    ScrollTrigger.addEventListener("refresh", syncChapterRanges);
    buildAnchors();
    let resizeTimer = 0;
    const onResize = () => {
      invalidateStageBoxes();
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => ScrollTrigger.refresh(), 100);
    };
    window.addEventListener("resize", onResize, { passive: true });
    const observer = new ResizeObserver(onResize);
    const main = document.querySelector("#main");
    if (main) observer.observe(main);
    for (const { el } of anchorsRef.current) observer.observe(el);
    return () => {
      observer.disconnect();
      ScrollTrigger.removeEventListener("refresh", syncChapterRanges);
      chapterRanges.current = [];
      invalidateStageBoxes();
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      pairsRef.current.forEach((p) => p.st.kill());
      pairsRef.current = [];
      bodyBlocksRef.current = [];
    };
  }, [intro]);

  // Pointer & touch gestures: tap = blast, drag = repel, long-press (180ms) = attract.
  useEffect(() => {
    const s = stateRef.current;

    let touchId: number | null = null;
    let pressId: number | null = null;
    const hasSelection = () => {
      const selection = window.getSelection();
      return Boolean(selection && !selection.isCollapsed);
    };

    const isInteractive = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          "[data-dots-debug], a, button, input, textarea, select, summary, [role='button'], [contenteditable]:not([contenteditable='false']), dialog[open], [role='dialog']:not([hidden])",
        ),
      );
    };

    const onDown = (e: PointerEvent) => {
      if (s.reducedMotion) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!e.isPrimary) return;
      if (
        isInteractive(e.target) ||
        hasSelection() ||
        useV4.getState().intro !== "live"
      )
        return;
      pressId = e.pointerId;

      s.isDown = true;
      s.downAt = performance.now();
      s.downClientX = e.clientX;
      s.downClientY = e.clientY;
      s.attractActive = false;

      v4Signal.pointer.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
      v4Signal.pointer.y = -(e.clientY / Math.max(1, innerHeight)) * 2 + 1;
      v4Signal.pointer.active = true;
    };

    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary || e.pointerId !== pressId) return;
      if (e.pointerType === "touch") {
        v4Signal.pointer.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
        v4Signal.pointer.y = -(e.clientY / Math.max(1, innerHeight)) * 2 + 1;
        v4Signal.pointer.active = true;
        // Moving before 180ms means drag/scroll, not a long-press attract or tap blast.
        if (
          s.isDown &&
          !s.attractActive &&
          Math.hypot(e.clientX - s.downClientX, e.clientY - s.downClientY) > 14
        ) {
          s.isDown = false;
        }
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!e.isPrimary || e.pointerId !== pressId) return;
      pressId = null;
      if (!s.isDown) return;
      const elapsed = performance.now() - s.downAt;
      const moved = Math.hypot(
        e.clientX - s.downClientX,
        e.clientY - s.downClientY,
      );
      const wasAttract = s.attractActive;

      s.isDown = false;
      s.attractActive = false;
      dotsRuntime.attractHold = s.debugAttract || s.imperativeAttract;
      if (e.pointerType === "touch") {
        v4Signal.pointer.active = false;
      }

      if (
        !s.reducedMotion &&
        !wasAttract &&
        elapsed < HOLD_ATTRACT_MS &&
        moved < 14 &&
        !isInteractive(e.target) &&
        !hasSelection()
      ) {
        const eng = engineRef.current;
        if (eng) {
          clientToWorldInto(e.clientX, e.clientY, s.tempWorld);
          eng.sim.triggerShockwave(
            s.tempWorld.x,
            s.tempWorld.y,
            dotsConfig.shockStrength,
          );
          emitDotsEvent("burst", {
            x: s.tempWorld.x,
            y: s.tempWorld.y,
            strength: dotsConfig.shockStrength,
          });
        }
      }
    };

    const release = () => {
      pressId = null;
      s.isDown = false;
      s.attractActive = false;
      dotsRuntime.attractHold = s.debugAttract || s.imperativeAttract;
    };

    const onCancel = (e: PointerEvent) => {
      if (e.pointerId !== pressId) return;
      release();
      if (e.pointerType === "touch" && touchId === null)
        v4Signal.pointer.active = false;
    };
    const onSelect = () => {
      if (hasSelection() && pressId !== null) release();
    };

    const onTouchStart = (e: TouchEvent) => {
      if (
        touchId !== null ||
        s.reducedMotion ||
        isInteractive(e.target) ||
        hasSelection() ||
        useV4.getState().intro !== "live"
      )
        return;
      touchId = e.changedTouches[0]?.identifier ?? null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (touchId === null || s.reducedMotion) return;
      for (let i = 0; i < e.touches.length; i++) {
        const touch = e.touches[i];
        if (touch.identifier !== touchId) continue;
        v4Signal.pointer.x = (touch.clientX / Math.max(1, innerWidth)) * 2 - 1;
        v4Signal.pointer.y = 1 - (touch.clientY / Math.max(1, innerHeight)) * 2;
        v4Signal.pointer.active = true;
        break;
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier !== touchId) continue;
        touchId = null;
        release();
        v4Signal.pointer.active = false;
        break;
      }
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("blur", release);
    document.addEventListener("selectionchange", onSelect);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("blur", release);
      document.removeEventListener("selectionchange", onSelect);
      release();
    };
  }, []);

  useEffect(() => {
    if (
      !matchMedia("(pointer: coarse)").matches ||
      typeof DeviceOrientationEvent === "undefined" ||
      "requestPermission" in DeviceOrientationEvent
    )
      return;
    const state = stateRef.current;
    const orient = (event: DeviceOrientationEvent) => {
      state.deviceTiltX = Math.max(
        -0.08,
        Math.min(0.08, ((event.beta ?? 45) - 45) / 200),
      );
      state.deviceTiltY = Math.max(
        -0.1,
        Math.min(0.1, (event.gamma ?? 0) / 160),
      );
    };
    window.addEventListener("deviceorientation", orient, { passive: true });
    return () => window.removeEventListener("deviceorientation", orient);
  }, []);

  useFrame((_, delta) => {
    const eng = engineRef.current;
    if (!eng) return;

    const s = stateRef.current;
    const dt = Math.min(delta, 0.05);
    s.time += dt;

    if (!s.glMarked) {
      s.glMarked = true;
      document.documentElement.setAttribute("data-v4-gl", "");
      useV4.getState().finishTask("scene");
    }

    const v4 = useV4.getState();
    if (v4.intro === "live") {
      s.reveal = Math.min(1, s.reveal + dt / (s.reducedMotion ? 0.3 : 0.85));
    }

    if (
      s.override &&
      (Math.abs(window.scrollY - s.override.scrollYAtStart) > 24 ||
        performance.now() >= s.override.holdUntil)
    ) {
      if (!s.override.done) s.override.resolve();
      s.override = null;
    }

    let fromId = "portrait";
    let toId = "portrait";
    let morphT = 0;
    let elA: HTMLElement | null = anchorsRef.current[0]?.el ?? null;
    let elB: HTMLElement | null = elA;

    if (s.override) {
      fromId = s.override.fromId;
      toId = s.override.toId;
      const elapsed = performance.now() - s.override.startTime;
      const raw = Math.min(1, elapsed / Math.max(1, s.override.duration));
      morphT = raw * raw * (3 - 2 * raw);
      if (raw >= 1 && !s.override.done) {
        s.override.done = true;
        s.override.resolve();
      }
      elA = s.override.fromEl;
      elB = s.override.toEl;
    } else if (pairsRef.current.length > 0 && v4.intro === "live") {
      const pairs = pairsRef.current;
      const y = window.scrollY;
      if (y <= pairs[0].st.start) {
        fromId = resolveEffectiveId(
          pairs[0].a,
          dotsConfig.workMode,
          dotsConfig.certsMode,
        );
        toId = fromId;
        morphT = 0;
        elA = pairs[0].a.el;
        elB = elA;
      } else {
        let matched = false;
        for (let i = 0; i < pairs.length; i++) {
          const p = pairs[i];
          const start = p.st.start;
          const end = Math.max(start + 40, p.st.end);
          if (y <= end) {
            const raw = Math.max(0, Math.min(1, (y - start) / (end - start)));
            morphT = Math.max(0, Math.min(1, (raw - 0.31) / 0.38));
            fromId = resolveEffectiveId(
              p.a,
              dotsConfig.workMode,
              dotsConfig.certsMode,
            );
            toId = resolveEffectiveId(
              p.b,
              dotsConfig.workMode,
              dotsConfig.certsMode,
            );
            elA = p.a.el;
            elB = p.b.el;
            matched = true;
            break;
          }
        }
        if (!matched) {
          const last = pairs[pairs.length - 1];
          fromId = resolveEffectiveId(
            last.b,
            dotsConfig.workMode,
            dotsConfig.certsMode,
          );
          toId = fromId;
          morphT = 0;
          elA = last.b.el;
          elB = elA;
        }
      }
    }

    let formA =
      s.transient.get(fromId) ?? getCachedFormation(fromId, eng.tierSpec.size);
    if (!formA) {
      void resolveFormation(fromId, eng.tierSpec.size);
      formA = eng.portrait;
    }
    let formB =
      s.transient.get(toId) ?? getCachedFormation(toId, eng.tierSpec.size);
    if (!formB) {
      void resolveFormation(toId, eng.tierSpec.size);
      formB = eng.portrait;
    }

    eng.sim.setTargets(formA.posTex, formB.posTex);
    eng.points.setColorTextures(formA.colTex, formB.colTex);
    if (s.transient.size) {
      for (const [id, form] of s.transient) {
        if (id === fromId || id === toId) continue;
        form.dispose();
        s.transient.delete(id);
      }
    }

    if (fromId !== s.lastFromId || toId !== s.lastToId) {
      if (fromId !== toId) {
        emitDotsEvent("morph", {
          from: fromId,
          to: toId,
          t: morphT,
          crossesSection: Boolean(
            !s.override &&
            elA &&
            elB &&
            elA.closest(".v4-section") !== elB.closest(".v4-section"),
          ),
        });
      }
      s.lastFromId = fromId;
      s.lastToId = toId;
    }

    const settledId = morphT >= 0.995 ? toId : morphT <= 0.005 ? fromId : null;
    if (settledId && settledId !== s.lastFormedId) {
      s.lastFormedId = settledId;
      emitDotsEvent("formed", { id: settledId });
    }

    dotsRuntime.fromId = fromId;
    dotsRuntime.toId = toId;
    dotsRuntime.morphT = morphT;

    // Derive the active pin from scroll bounds, even when crossing several
    // ScrollTriggers in one frame invokes their leave callbacks out of order.
    let txId = 0;
    let txProgress = 0;
    let txVariant = 0;
    const ranges = chapterRanges.current;
    if (!s.reducedMotion && v4.intro === "live") {
      const y = window.scrollY;
      for (let i = 0; i < ranges.length; i++) {
        const range = ranges[i];
        if (y <= range.start || y >= range.end) continue;
        const progress = (y - range.start) / (range.end - range.start);
        if (progress <= 0.002 || progress >= 0.998) continue;
        txId = range.id;
        txProgress = progress;
        txVariant = range.variant;
        break;
      }
    }
    const txActiveNow = txId > 0;

    if (s.override) {
      if (elA && elementToWorldInto(elA, s.tempBox).onScreen) {
        fitAnchorBoxInto(elA, formA.aspect, s.lastAnchorA, s.tempBox, s.boxA);
      } else {
        fitCenterFallbackInto(formA.aspect, s.boxA);
      }
      if (elB && elementToWorldInto(elB, s.tempBox).onScreen) {
        fitAnchorBoxInto(elB, formB.aspect, s.lastAnchorB, s.tempBox, s.boxB);
      } else {
        fitCenterFallbackInto(formB.aspect, s.boxB);
      }
    } else if (txActiveNow && txId >= 2) {
      // Center incoming transitions cleanly in the stage viewport while destination anchors sit below the pin.
      fitCenterFallbackInto(formA.aspect, s.boxA);
      fitCenterFallbackInto(formB.aspect, s.boxB);
      morphT = txProgress;
    } else {
      if (elA) {
        fitAnchorBoxInto(elA, formA.aspect, s.lastAnchorA, s.tempBox, s.boxA);
      } else {
        fitCenterFallbackInto(formA.aspect, s.boxA);
      }
      if (elB) {
        fitAnchorBoxInto(elB, formB.aspect, s.lastAnchorB, s.tempBox, s.boxB);
      } else {
        fitCenterFallbackInto(formB.aspect, s.boxB);
      }
    }

    const idleBlend =
      (fromId === "field" ? 1 - morphT : 0) + (toId === "field" ? morphT : 0);
    if (idleBlend && !s.reducedMotion) {
      const driftX = Math.sin(s.time * 0.32) * stageState.view.x * 0.075;
      const driftY = Math.sin(s.time * 0.41) * stageState.view.y * 0.055;
      if (fromId === "field") {
        s.boxA.x += driftX;
        s.boxA.y += driftY;
      }
      if (toId === "field") {
        s.boxB.x += driftX;
        s.boxB.y += driftY;
      }
    }

    s.lastAnchorA.x = s.boxA.x;
    s.lastAnchorA.y = s.boxA.y;
    s.lastAnchorA.width = s.boxA.width;
    s.lastAnchorA.height = s.boxA.height;
    s.lastAnchorB.x = s.boxB.x;
    s.lastAnchorB.y = s.boxB.y;
    s.lastAnchorB.width = s.boxB.width;
    s.lastAnchorB.height = s.boxB.height;

    stageState.activeVisible = true;
    eng.points.mesh.visible = true;

    // Dim smoothly if the particle form overlaps body copy blocks on narrow viewports.
    const kUnit = Math.max(0.0001, stageState.unit);
    const activeCx =
      (s.boxA.x + (s.boxB.x - s.boxA.x) * morphT) / kUnit + innerWidth * 0.5;
    const activeCy =
      -(s.boxA.y + (s.boxB.y - s.boxA.y) * morphT) / kUnit + innerHeight * 0.5;
    const activeHalfW =
      ((s.boxA.width + (s.boxB.width - s.boxA.width) * morphT) / kUnit) * 0.44;
    const activeHalfH =
      ((s.boxA.height + (s.boxB.height - s.boxA.height) * morphT) / kUnit) *
      0.44;
    const formArea = Math.max(1, activeHalfW * 2 * activeHalfH * 2);

    let maxOverlapRatio = 0;
    const scrollY = window.scrollY;
    const scrollX = window.scrollX;
    const blocks = bodyBlocksRef.current;
    for (let i = 0; i < blocks.length; i++) {
      const r = getStageBox(blocks[i]);
      const top = r.top - scrollY;
      const bottom = r.bottom - scrollY;
      if (bottom <= 0 || top >= innerHeight || r.width <= 0) continue;
      const ix = Math.max(
        0,
        Math.min(activeCx + activeHalfW, r.right - scrollX) -
          Math.max(activeCx - activeHalfW, r.left - scrollX),
      );
      const iy = Math.max(
        0,
        Math.min(activeCy + activeHalfH, bottom) -
          Math.max(activeCy - activeHalfH, top),
      );
      const ratio = (ix * iy) / formArea;
      if (ratio > maxOverlapRatio) maxOverlapRatio = ratio;
    }
    const wantOpacity = maxOverlapRatio > 0.14 ? 0.38 : 1;
    s.opacity += (wantOpacity - s.opacity) * (1 - Math.exp(-dt * 6));

    // Hold-to-attract activates after 180ms of steady pointer down.
    if (
      s.isDown &&
      !s.reducedMotion &&
      !s.attractActive &&
      performance.now() - s.downAt >= HOLD_ATTRACT_MS
    ) {
      s.attractActive = true;
      dotsRuntime.attractHold = true;
    }

    const wantAttract =
      !s.reducedMotion &&
      (s.attractActive || s.debugAttract || s.imperativeAttract);
    s.attractBlend +=
      ((wantAttract ? 1 : 0) - s.attractBlend) *
      (1 - Math.exp(-dt * (wantAttract ? 11 : 16)));

    const p = v4Signal.pointer;
    const pointerWorldX = p.x * stageState.view.x * 0.5;
    const pointerWorldY = p.y * stageState.view.y * 0.5;

    if (p.active && s.hasPrevPointer && dt > 0.0001) {
      const rawVx = (pointerWorldX - s.prevPointerX) / dt;
      const rawVy = (pointerWorldY - s.prevPointerY) / dt;
      const k = 1 - Math.exp(-dt * 14);
      s.pointerVx += (rawVx - s.pointerVx) * k;
      s.pointerVy += (rawVy - s.pointerVy) * k;
    } else {
      s.pointerVx *= 0.85;
      s.pointerVy *= 0.85;
    }
    s.prevPointerX = pointerWorldX;
    s.prevPointerY = pointerWorldY;
    s.hasPrevPointer = p.active;

    const portraitA = fromId === "portrait";
    const portraitB = toId === "portrait";
    const pinMix =
      !dotsRuntime.renderPins || txActiveNow
        ? 0
        : (portraitA ? 1 - morphT : 0) + (portraitB ? morphT : 0);
    const voxelA = !!formA.slabPitch;
    const voxelB = !!formB.slabPitch;
    const useSlabs = dotsRuntime.renderPins;
    const sectionFlight = txActiveNow && txId >= 2 && !s.override;
    const ring = sectionFlight && useSlabs ? ringEnvelope(txProgress) : 0;
    const morphForSlabs = s.reducedMotion ? Number(morphT >= 0.5) : morphT;
    const slabEligibleA = portraitA || voxelA;
    const slabEligibleB = portraitB || voxelB;
    const slabCoverage =
      (slabEligibleA ? 1 - morphForSlabs : 0) +
      (slabEligibleB ? morphForSlabs : 0);
    const calmFade =
      s.reducedMotion && fromId !== toId ? Math.abs(morphT * 2 - 1) : 1;
    const voxelMix = (voxelA ? 1 - morphT : 0) + (voxelB ? morphT : 0);
    const slabMix = useSlabs ? Math.max(slabCoverage, ring) : 0;
    const travel =
      s.reducedMotion || fromId === toId ? 0 : Math.sin(Math.PI * morphT);
    applyCameraRig(
      camera,
      station,
      v4Sections.indexOf(v4.section),
      sectionFlight ? txId : 0,
      txProgress,
      s.reducedMotion,
      tier === "low",
    );
    const canTilt = p.active && !s.reducedMotion && tier !== "low";
    const idleMotion = s.reducedMotion ? 0 : idleBlend;
    // Turn around the portrait anchor so the relative camera orbit cannot
    // shift the DOM-aligned scene or the other chapters.
    const orbitX = -0.065 + (canTilt ? -p.y * 0.11 : s.deviceTiltX);
    const orbitY = 0.105 + (canTilt ? p.x * 0.14 : s.deviceTiltY);
    const wantTiltX =
      (canTilt ? -p.y * 0.085 : 0) * (1 - pinMix) * (1 - idleMotion) +
      (!s.reducedMotion ? orbitX * pinMix - 0.11 * voxelMix : 0) +
      Math.sin(s.time * 0.23) * 0.28 * idleMotion;
    const wantTiltY =
      (canTilt ? p.x * 0.11 : 0) * (1 - pinMix) * (1 - idleMotion) +
      (!s.reducedMotion ? orbitY * pinMix + 0.14 * voxelMix : 0) +
      Math.sin(s.time * 0.19) * 0.5 * idleMotion;
    const tk = 1 - Math.exp(-dt * 5.5);
    s.tiltX += (wantTiltX - s.tiltX) * tk;
    s.tiltY += (wantTiltY - s.tiltY) * tk;

    // Light inversion mode when Projects spotlight disc expands, or via debug tone override.
    const wantTone =
      dotsConfig.toneMode === "light"
        ? 1
        : dotsConfig.toneMode === "dark"
          ? 0
          : v4Signal.spotlight.tone;
    s.tone +=
      (wantTone - s.tone) * (1 - Math.exp(-dt * (s.reducedMotion ? 60 : 12)));
    dotsRuntime.tone = s.tone;
    const spotLens = s.reducedMotion ? 0 : v4Signal.spotlight.lens;

    if (s.imperativeAttract) {
      s.attractPos.x = s.imperativeAttractPos.x;
      s.attractPos.y = s.imperativeAttractPos.y;
    } else if (s.debugAttract && !s.attractActive) {
      s.attractPos.x = s.boxA.x + (s.boxB.x - s.boxA.x) * morphT;
      s.attractPos.y = s.boxA.y + (s.boxB.y - s.boxA.y) * morphT;
    } else {
      s.attractPos.x = pointerWorldX;
      s.attractPos.y = pointerWorldY;
    }

    const sp = s.simStepParams;
    sp.dt = dt;
    sp.time = s.time;
    sp.anchorA = s.boxA;
    sp.anchorB = s.boxB;
    sp.tiltX = s.tiltX;
    sp.tiltY = s.tiltY;
    sp.pointerX = pointerWorldX;
    sp.pointerY = pointerWorldY;
    sp.pointerVx = s.pointerVx;
    sp.pointerVy = s.pointerVy;
    sp.pointerActive =
      p.active && !s.reducedMotion && !sectionFlight && idleMotion < 0.5;
    sp.pinMix = pinMix;
    sp.pinSpan = portraitA ? s.boxA.width : s.boxB.width;
    sp.solidMix = voxelMix;
    const centerX = s.boxA.x + (s.boxB.x - s.boxA.x) * morphT;
    const centerY = s.boxA.y + (s.boxB.y - s.boxA.y) * morphT;
    const follow =
      !sectionFlight && !s.override && !s.reducedMotion && s.followReady
        ? 1 - travel * 0.58
        : 0;
    sp.shiftX = (centerX - s.followX) * follow;
    sp.shiftY = (centerY - s.followY) * follow;
    s.followX = centerX;
    s.followY = centerY;
    s.followReady = !sectionFlight && !s.override;
    sp.gridSettle =
      !txActiveNow && (morphT < 0.01 || morphT > 0.99) ? voxelMix : 0;
    sp.ring = ring;
    sp.attractX = s.attractPos.x;
    sp.attractY = s.attractPos.y;
    sp.attract = s.attractBlend;
    sp.scrollVel = s.reducedMotion ? 0 : v4Signal.velocity;
    sp.viewHeight = stageState.view.y;
    sp.morph = morphT;
    sp.lens = spotLens;
    const txSimple = tier === "low" || innerWidth < 768 ? 1 : 0;
    sp.txId = txId;
    sp.txProgress = txProgress;
    sp.txVariant = txVariant;
    sp.txSimple = txSimple;
    sp.txAnchorX = s.boxA.x + (s.boxB.x - s.boxA.x) * morphT;
    sp.txAnchorY = s.boxA.y + (s.boxB.y - s.boxA.y) * morphT;
    sp.reducedMotion = s.reducedMotion;
    eng.sim.step(sp);

    const pp = s.pointsParams;
    pp.renderer = gl;
    pp.camera = camera;
    pp.posTex = eng.sim.positionTexture;
    pp.velTex = eng.sim.velocityTexture;
    pp.tier = eng.tierSpec;
    pp.morph = morphT;
    pp.reveal = 1 - Math.pow(1 - s.reveal, 3);
    pp.anchorWidth = s.boxA.width + (s.boxB.width - s.boxA.width) * morphT;
    pp.attractBlend = s.attractBlend;
    pp.boneMixA = fromId === "portrait" ? dotsConfig.boneMix : formA.boneMix;
    pp.boneMixB = toId === "portrait" ? dotsConfig.boneMix : formB.boneMix;
    pp.tone = s.tone;
    pp.spotCx = v4Signal.spotlight.cx;
    pp.spotCy = v4Signal.spotlight.cy;
    pp.spotRadius =
      dotsConfig.toneMode === "light" ? 0 : v4Signal.spotlight.radiusWorld;
    pp.pointerX = pointerWorldX;
    pp.pointerY = pointerWorldY;
    pp.pointerActive = p.active && !s.reducedMotion;
    pp.lens = spotLens;
    pp.txId = txId;
    pp.txProgress = txProgress;
    pp.txSimple = txSimple;
    pp.reducedMotion = s.reducedMotion;
    pp.opacity = s.opacity * (1 - slabMix);
    eng.points.mesh.visible = pp.opacity > 0.01;
    eng.slabs.setFormation(
      portraitA ? eng.portrait.colTex : formA.colTex,
      portraitB ? eng.portrait.colTex : formB.colTex,
      portraitA ? eng.slabs.count : (formA.slabCount ?? 0),
      portraitB ? eng.slabs.count : (formB.slabCount ?? 0),
      portraitA,
      portraitB,
      morphForSlabs,
      ring,
      stageState.view.y,
      travel,
    );
    const pitchA = (formA.slabPitch ?? 1 / eng.slabs.side) * s.boxA.width;
    const pitchB =
      (formB.slabPitch ?? (portraitB ? 1 / eng.slabs.side : 0.016)) *
      s.boxB.width;
    const pitch = pitchA + (pitchB - pitchA) * morphForSlabs;
    eng.slabs.update(
      pp.posTex,
      pp.velTex,
      Math.max(pitch, ring * 0.055),
      s.tiltX,
      s.tiltY,
      slabMix * calmFade * s.opacity * pp.reveal,
      gl.getPixelRatio(),
      s.tone,
    );
    dotsRuntime.slabCount = eng.slabs.mesh.visible
      ? eng.slabs.mesh.geometry.instanceCount
      : 0;
    eng.points.update(pp);
    eng.points.updateImpact(stageState.view, s.opacity, s.reducedMotion);
    eng.emission?.update(s.time, gl.getPixelRatio());
  });

  return null;
}
