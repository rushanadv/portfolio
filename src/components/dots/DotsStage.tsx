"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { site } from "@/content/site";
import {
  attachDotsController,
  emitDotsEvent,
  exposeDotsGlobal,
} from "@/lib/dots/api";
import {
  dotsConfig,
  dotsRuntime,
  type PortraitSampleMode,
  type WorkDotsMode,
} from "@/lib/dots/config";
import { DotsPoints } from "@/lib/dots/DotsPoints";
import { DotsSim, type SimAnchor } from "@/lib/dots/DotsSim";
import {
  clearFormationCache,
  getCachedFormation,
  hasFormation,
  resolveFormation,
  type ResolvedFormation,
} from "@/lib/dots/formations";
import {
  ensureSiteFormations,
  preloadSiteFormations,
} from "@/lib/dots/siteFormations";
import { DOTS_TIERS, type DotsTier } from "@/lib/dots/tiers";
import { registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { useV4, v4Signal } from "@/lib/v4/store";
import { elementToWorld, stageState } from "@/components/v4/stage/stageState";

const HOLD_ATTRACT_MS = 180;

interface AnchorEntry {
  baseId: string;
  el: HTMLElement;
  triggerEl: HTMLElement;
}

interface PairTrigger {
  a: AnchorEntry;
  b: AnchorEntry;
  st: ScrollTrigger;
}

function clientToWorld(clientX: number, clientY: number) {
  const ndcX = (clientX / Math.max(1, innerWidth)) * 2 - 1;
  const ndcY = -(clientY / Math.max(1, innerHeight)) * 2 + 1;
  return {
    x: ndcX * stageState.view.x * 0.5,
    y: ndcY * stageState.view.y * 0.5,
  };
}

/** Fit a formation's natural aspect ratio inside an anchor box on screen. */
function fitAnchorBox(
  el: HTMLElement,
  aspect: number,
  fallback: SimAnchor,
): SimAnchor {
  const box = elementToWorld(el);
  if (box.width <= 0.01 || box.height <= 0.01) return fallback;
  const boxAspect = box.width / box.height;
  let width = box.width;
  let height = box.height;
  if (boxAspect > aspect) {
    width = box.height * aspect;
  } else {
    height = box.width / Math.max(0.05, aspect);
  }
  return { x: box.x, y: box.y, width, height };
}

function resolveEffectiveId(baseId: string, workMode: WorkDotsMode): string {
  if (workMode === "image" && baseId.startsWith("project:")) {
    const imgId = `project-image:${baseId.slice("project:".length)}`;
    if (hasFormation(imgId)) return imgId;
  }
  return baseId;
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
    tierSpec: (typeof DOTS_TIERS)[DotsTier];
    portrait: ResolvedFormation;
  } | null>(null);

  const pairsRef = useRef<PairTrigger[]>([]);
  const anchorsRef = useRef<AnchorEntry[]>([]);
  const fallbackRef = useRef(onFallback2d);
  fallbackRef.current = onFallback2d;

  const stateRef = useRef({
    time: 0,
    reveal: 0,
    tiltX: 0,
    tiltY: 0,
    tone: 0,
    prevPointerX: 0,
    prevPointerY: 0,
    pointerVx: 0,
    pointerVy: 0,
    hasPrevPointer: false,
    isDown: false,
    downAt: 0,
    downClientX: 0,
    downClientY: 0,
    pointerType: "mouse",
    attractActive: false,
    debugAttract: false,
    imperativeAttract: false,
    imperativeAttractPos: { x: 0, y: 0 },
    attractBlend: 0,
    glMarked: false,
    reducedMotion: false,
    lastAnchorA: { x: 0, y: 0, width: 6, height: 6 },
    lastAnchorB: { x: 0, y: 0, width: 6, height: 6 },
    lastFromId: "portrait",
    lastToId: "portrait",
    lastFormedId: "portrait",
    override: null as null | {
      fromId: string;
      toId: string;
      startTime: number;
      duration: number;
      scrollYAtStart: number;
      done: boolean;
      resolve: () => void;
    },
  });

  // Initialize formations, GPGPU sim, Points renderer, and imperative API.
  useEffect(() => {
    let disposed = false;
    const tierSpec = DOTS_TIERS[tier];
    const s = stateRef.current;
    s.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    s.glMarked = false;
    s.reveal = 0;

    dotsRuntime.tier = tier;
    dotsRuntime.count = tierSpec.count;
    dotsRuntime.reducedMotion = s.reducedMotion;

    const search = new URLSearchParams(window.location.search);
    const paramSample = search.get("sample");
    if (paramSample === "dark" || paramSample === "bright") {
      dotsConfig.sampleMode = paramSample;
    }
    const paramWork = search.get("workDots");
    if (paramWork === "image" || paramWork === "text") {
      dotsConfig.workMode = paramWork;
    }

    ensureSiteFormations();
    exposeDotsGlobal();
    clearFormationCache(tierSpec.size);

    const requestFormation = (id: string) => {
      const cached = getCachedFormation(id, tierSpec.size);
      if (cached) return cached;
      void resolveFormation(id, tierSpec.size);
      return engineRef.current?.portrait ?? null;
    };

    void (async () => {
      try {
        const portrait = await resolveFormation("portrait", tierSpec.size);
        if (disposed) return;

        const heroEl = document.querySelector<HTMLElement>(
          '[data-dots="portrait"]',
        );
        const initialAnchor = heroEl
          ? fitAnchorBox(heroEl, portrait.aspect, {
              x: 0,
              y: 0,
              width: 6,
              height: 6,
            })
          : { x: 0, y: 0, width: 6, height: 6 };
        s.lastAnchorA = { ...initialAnchor };
        s.lastAnchorB = { ...initialAnchor };

        const sim = new DotsSim(
          tierSpec.size,
          gl,
          portrait.posData,
          initialAnchor,
          portrait.posTex,
          s.reducedMotion,
        );
        const points = new DotsPoints(tierSpec, gl, portrait.colTex);
        scene.add(points.mesh);

        engineRef.current = { sim, points, tierSpec, portrait };

        // Pre-warm remaining page formations off the critical render path.
        void preloadSiteFormations(tierSpec.size);
        if (dotsConfig.workMode === "image") {
          for (const p of site.projects) {
            if (p.featured && p.coverImage) {
              void resolveFormation(`project-image:${p.slug}`, tierSpec.size);
            }
          }
        }

        const fireBurst = (x?: number, y?: number, strength?: number) => {
          const eng = engineRef.current;
          if (!eng) return;
          const world =
            x !== undefined && y !== undefined
              ? clientToWorld(x, y)
              : { x: s.lastAnchorA.x, y: s.lastAnchorA.y };
          const power = strength ?? dotsConfig.shockStrength;
          eng.sim.triggerShockwave(world.x, world.y, power);
          emitDotsEvent("burst", { x: world.x, y: world.y, strength: power });
        };

        attachDotsController({
          morphTo: (id, opts) => {
            if (!hasFormation(id)) {
              return Promise.reject(new Error(`Unknown formation "${id}"`));
            }
            const currentId = s.override?.toId ?? s.lastToId ?? "portrait";
            if (s.override && !s.override.done) {
              s.override.resolve();
            }
            void resolveFormation(id, tierSpec.size);
            return new Promise<void>((resolve) => {
              s.override = {
                fromId: currentId,
                toId: id,
                startTime: performance.now(),
                duration: s.reducedMotion ? 260 : (opts?.duration ?? 1100),
                scrollYAtStart: window.scrollY,
                done: false,
                resolve,
              };
              emitDotsEvent("morph", { from: currentId, to: id, t: 0 });
            });
          },
          burst: fireBurst,
          attract: (x, y) => {
            if (s.reducedMotion) return;
            s.imperativeAttract = true;
            s.imperativeAttractPos =
              x !== undefined && y !== undefined
                ? clientToWorld(x, y)
                : { x: s.lastAnchorA.x, y: s.lastAnchorA.y };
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
          void resolveFormation("portrait", tierSpec.size).then((next) => {
            if (disposed || !engineRef.current) return;
            engineRef.current.portrait = next;
          });
        };
        dotsRuntime.debugSetWorkMode = (mode: WorkDotsMode) => {
          dotsConfig.workMode = mode;
          if (mode === "image") {
            for (const p of site.projects) {
              if (p.featured && p.coverImage) {
                void resolveFormation(`project-image:${p.slug}`, tierSpec.size);
              }
            }
          }
        };

        void requestFormation;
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
      attachDotsController(null);
      dotsRuntime.debugBlast = null;
      dotsRuntime.debugToggleAttract = null;
      dotsRuntime.debugSetSampleMode = null;
      dotsRuntime.debugSetWorkMode = null;
      dotsRuntime.attractHold = false;
      if (s.override && !s.override.done) {
        s.override.resolve();
        s.override = null;
      }
      const eng = engineRef.current;
      if (eng) {
        scene.remove(eng.points.mesh);
        eng.points.dispose();
        eng.sim.dispose();
        engineRef.current = null;
      }
      clearFormationCache();
      document.documentElement.removeAttribute("data-v4-gl");
    };
  }, [tier, gl, scene]);

  // Declarative [data-dots] ScrollTrigger choreography.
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
        const triggerEl =
          (trigSel ? document.querySelector<HTMLElement>(trigSel) : null) ?? el;
        entries.push({ baseId, el, triggerEl });
      }
      anchorsRef.current = entries;

      for (let i = 0; i < entries.length - 1; i++) {
        const a = entries[i];
        const b = entries[i + 1];
        const st = ScrollTrigger.create({
          trigger: a.triggerEl,
          start: "center 50%",
          endTrigger: b.triggerEl,
          end: "center 50%",
          scrub: true,
        });
        pairsRef.current.push({ a, b, st });
      }
      ScrollTrigger.refresh();
    };

    buildAnchors();
    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      pairsRef.current.forEach((p) => p.st.kill());
      pairsRef.current = [];
    };
  }, [intro]);

  // Pointer & touch gestures for shockwave, hover repel, and 180ms hold-to-attract.
  useEffect(() => {
    const s = stateRef.current;

    const isDebugOrInteractive = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          "[data-dots-debug], a, button, input, textarea, select, summary, [role='button']",
        ),
      );
    };

    const onDown = (e: PointerEvent) => {
      if (s.reducedMotion) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!e.isPrimary) return;
      if (
        e.target instanceof Element &&
        e.target.closest("[data-dots-debug]")
      ) {
        return;
      }

      s.isDown = true;
      s.downAt = performance.now();
      s.downClientX = e.clientX;
      s.downClientY = e.clientY;
      s.pointerType = e.pointerType;
      s.attractActive = false;

      v4Signal.pointer.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
      v4Signal.pointer.y = -(e.clientY / Math.max(1, innerHeight)) * 2 + 1;
      v4Signal.pointer.active = true;
    };

    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      if (e.pointerType === "touch") {
        v4Signal.pointer.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
        v4Signal.pointer.y = -(e.clientY / Math.max(1, innerHeight)) * 2 + 1;
        v4Signal.pointer.active = true;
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
      if (!e.isPrimary || !s.isDown) return;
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
        !isDebugOrInteractive(e.target)
      ) {
        const eng = engineRef.current;
        if (eng) {
          const w = clientToWorld(e.clientX, e.clientY);
          eng.sim.triggerShockwave(w.x, w.y, dotsConfig.shockStrength);
          emitDotsEvent("burst", {
            x: w.x,
            y: w.y,
            strength: dotsConfig.shockStrength,
          });
        }
      }
    };

    const onCancel = () => {
      s.isDown = false;
      s.attractActive = false;
      dotsRuntime.attractHold = s.debugAttract || s.imperativeAttract;
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onCancel, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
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

    // Clear imperative override once the visitor scrolls away.
    if (
      s.override &&
      Math.abs(window.scrollY - s.override.scrollYAtStart) > 24
    ) {
      if (!s.override.done) s.override.resolve();
      s.override = null;
    }

    let fromId = "portrait";
    let toId = "portrait";
    let morphT = 0;
    let elA: HTMLElement | null =
      anchorsRef.current[0]?.el ??
      document.querySelector<HTMLElement>('[data-dots="portrait"]');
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
        emitDotsEvent("formed", { id: toId });
      }
      elA =
        document.querySelector<HTMLElement>(`[data-dots="${fromId}"]`) ?? elA;
      elB = document.querySelector<HTMLElement>(`[data-dots="${toId}"]`) ?? elA;
    } else if (pairsRef.current.length > 0 && v4.intro === "live") {
      const pairs = pairsRef.current;
      const y = window.scrollY;
      if (y <= pairs[0].st.start) {
        fromId = resolveEffectiveId(pairs[0].a.baseId, dotsConfig.workMode);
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
            morphT = Math.max(0, Math.min(1, (raw - 0.16) / 0.68));
            fromId = resolveEffectiveId(p.a.baseId, dotsConfig.workMode);
            toId = resolveEffectiveId(p.b.baseId, dotsConfig.workMode);
            elA = p.a.el;
            elB = p.b.el;
            matched = true;
            break;
          }
        }
        if (!matched) {
          const last = pairs[pairs.length - 1];
          fromId = resolveEffectiveId(last.b.baseId, dotsConfig.workMode);
          toId = fromId;
          morphT = 0;
          elA = last.b.el;
          elB = elA;
        }
      }
    }

    // Resolve target textures (trigger lazy build if uncached, fallback cleanly to portrait).
    const getOrRequest = (id: string): ResolvedFormation => {
      const cached = getCachedFormation(id, eng.tierSpec.size);
      if (cached) return cached;
      void resolveFormation(id, eng.tierSpec.size);
      return eng.portrait;
    };

    const formA = getOrRequest(fromId);
    const formB = getOrRequest(toId);
    eng.sim.setTargets(formA.posTex, formB.posTex);
    eng.points.setColorTextures(formA.colTex, formB.colTex);

    if (fromId !== s.lastFromId || toId !== s.lastToId) {
      if (fromId !== toId) {
        emitDotsEvent("morph", { from: fromId, to: toId, t: morphT });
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

    const centerFallback: SimAnchor = {
      x: 0,
      y: 0,
      width: Math.min(stageState.view.x * 0.56, stageState.view.y * 0.56),
      height: Math.min(stageState.view.x * 0.56, stageState.view.y * 0.56),
    };

    const fitFallback = (aspect: number): SimAnchor => {
      const boxAspect = centerFallback.width / centerFallback.height;
      return boxAspect > aspect
        ? {
            x: 0,
            y: 0,
            width: centerFallback.height * aspect,
            height: centerFallback.height,
          }
        : {
            x: 0,
            y: 0,
            width: centerFallback.width,
            height: centerFallback.width / Math.max(0.05, aspect),
          };
    };

    const boxA =
      s.override && (!elA || !elementToWorld(elA).onScreen)
        ? fitFallback(formA.aspect)
        : elA
          ? fitAnchorBox(elA, formA.aspect, s.lastAnchorA)
          : fitFallback(formA.aspect);

    const boxB =
      s.override && (!elB || !elementToWorld(elB).onScreen)
        ? fitFallback(formB.aspect)
        : elB
          ? fitAnchorBox(elB, formB.aspect, s.lastAnchorB)
          : fitFallback(formB.aspect);

    s.lastAnchorA = boxA;
    s.lastAnchorB = boxB;

    stageState.activeVisible = true;
    eng.points.mesh.visible = true;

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

    // Gentle cursor tilt revealing Z-depth relief on desktop.
    const canTilt = p.active && !s.reducedMotion && tier !== "low";
    const wantTiltX = canTilt ? -p.y * 0.085 : 0;
    const wantTiltY = canTilt ? p.x * 0.11 : 0;
    const tk = 1 - Math.exp(-dt * 5.5);
    s.tiltX += (wantTiltX - s.tiltX) * tk;
    s.tiltY += (wantTiltY - s.tiltY) * tk;

    // Smooth light/dark tone inversion matching Capabilities bone backdrop.
    const wantTone = v4.section === "capabilities" ? 1 : 0;
    s.tone +=
      (wantTone - s.tone) * (1 - Math.exp(-dt * (s.reducedMotion ? 60 : 5)));

    const attractPos = s.imperativeAttract
      ? s.imperativeAttractPos
      : s.debugAttract && !s.attractActive
        ? {
            x: boxA.x + (boxB.x - boxA.x) * morphT,
            y: boxA.y + (boxB.y - boxA.y) * morphT,
          }
        : { x: pointerWorldX, y: pointerWorldY };

    eng.sim.step({
      dt,
      time: s.time,
      anchorA: boxA,
      anchorB: boxB,
      tiltX: s.tiltX,
      tiltY: s.tiltY,
      pointerX: pointerWorldX,
      pointerY: pointerWorldY,
      pointerVx: s.pointerVx,
      pointerVy: s.pointerVy,
      pointerActive: p.active && !s.reducedMotion,
      attractX: attractPos.x,
      attractY: attractPos.y,
      attract: s.attractBlend,
      scrollVel: s.reducedMotion ? 0 : v4Signal.velocity,
      viewHeight: stageState.view.y,
      morph: morphT,
      reducedMotion: s.reducedMotion,
    });

    const easedReveal = 1 - Math.pow(1 - s.reveal, 3);
    const activeWidth = boxA.width + (boxB.width - boxA.width) * morphT;
    const boneMixA = fromId === "portrait" ? dotsConfig.boneMix : formA.boneMix;
    const boneMixB = toId === "portrait" ? dotsConfig.boneMix : formB.boneMix;

    eng.points.update({
      renderer: gl,
      camera,
      posTex: eng.sim.positionTexture,
      velTex: eng.sim.velocityTexture,
      tier: eng.tierSpec,
      morph: morphT,
      reveal: easedReveal,
      anchorWidth: activeWidth,
      attractBlend: s.attractBlend,
      boneMixA,
      boneMixB,
      tone: s.tone,
      reducedMotion: s.reducedMotion,
      opacity: 1,
    });
  });

  return null;
}
