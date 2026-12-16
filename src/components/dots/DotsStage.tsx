"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import { site } from "@/content/site";
import {
  dotsConfig,
  dotsRuntime,
  type PortraitSampleMode,
} from "@/lib/dots/config";
import { DotsPoints } from "@/lib/dots/DotsPoints";
import { DotsSim } from "@/lib/dots/DotsSim";
import {
  samplePortraitFormation,
  type SampledFormation,
} from "@/lib/dots/samplePortrait";
import { DOTS_TIERS, type DotsTier } from "@/lib/dots/tiers";
import { useV4, v4Signal } from "@/lib/v4/store";
import { elementToWorld, stageState } from "@/components/v4/stage/stageState";

const HOLD_ATTRACT_MS = 180;

function clientToWorld(clientX: number, clientY: number) {
  const ndcX = (clientX / Math.max(1, innerWidth)) * 2 - 1;
  const ndcY = -(clientY / Math.max(1, innerHeight)) * 2 + 1;
  return {
    x: ndcX * stageState.view.x * 0.5,
    y: ndcY * stageState.view.y * 0.5,
  };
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

  const engineRef = useRef<{
    sim: DotsSim;
    points: DotsPoints;
    formation: SampledFormation;
    tierSpec: (typeof DOTS_TIERS)[DotsTier];
  } | null>(null);

  const fallbackRef = useRef(onFallback2d);
  fallbackRef.current = onFallback2d;

  const stateRef = useRef({
    time: 0,
    reveal: 0,
    tiltX: 0,
    tiltY: 0,
    prevPointerX: 0,
    prevPointerY: 0,
    pointerVx: 0,
    pointerVy: 0,
    hasPrevPointer: false,
    isDown: false,
    downAt: 0,
    downClientX: 0,
    downClientY: 0,
    lastClientX: 0,
    lastClientY: 0,
    pointerType: "mouse",
    attractActive: false,
    debugAttract: false,
    attractBlend: 0,
    glMarked: false,
    reducedMotion: false,
    lastAnchor: { x: 0, y: 0, width: 6, height: 6 },
  });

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

    const rebuildPortrait = async (mode: PortraitSampleMode) => {
      const next = await samplePortraitFormation(
        site.avatar.image,
        tierSpec.size,
        { mode, depthScale: dotsConfig.depthScale },
      );
      if (disposed) {
        next.dispose();
        return;
      }
      const current = engineRef.current;
      if (!current) {
        next.dispose();
        return;
      }
      const prev = current.formation;
      current.formation = next;
      current.sim.setTargets(next.posTex, next.posTex);
      current.points.setColorTextures(next.colTex, next.colTex);
      prev.dispose();
    };

    void (async () => {
      try {
        const formation = await samplePortraitFormation(
          site.avatar.image,
          tierSpec.size,
          {
            mode: dotsConfig.sampleMode,
            depthScale: dotsConfig.depthScale,
          },
        );
        if (disposed) {
          formation.dispose();
          return;
        }

        const heroEl = document.querySelector('[data-stage="hero"]');
        const initialAnchor = heroEl
          ? elementToWorld(heroEl)
          : { x: 0, y: 0, width: 6, height: 6, onScreen: true };
        s.lastAnchor = {
          x: initialAnchor.x,
          y: initialAnchor.y,
          width: Math.max(0.5, initialAnchor.width),
          height: Math.max(0.5, initialAnchor.height),
        };

        const sim = new DotsSim(
          tierSpec.size,
          gl,
          formation.posData,
          s.lastAnchor,
          formation.posTex,
          s.reducedMotion,
        );
        const points = new DotsPoints(tierSpec, gl, formation.colTex);
        scene.add(points.mesh);

        engineRef.current = { sim, points, formation, tierSpec };

        dotsRuntime.debugBlast = () => {
          const eng = engineRef.current;
          if (!eng) return;
          eng.sim.triggerShockwave(
            s.lastAnchor.x,
            s.lastAnchor.y,
            dotsConfig.shockStrength,
          );
        };
        dotsRuntime.debugToggleAttract = () => {
          s.debugAttract = !s.debugAttract;
          dotsRuntime.attractHold = s.attractActive || s.debugAttract;
          return s.debugAttract;
        };
        dotsRuntime.debugSetSampleMode = (mode) => {
          dotsConfig.sampleMode = mode;
          void rebuildPortrait(mode);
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
      dotsRuntime.debugBlast = null;
      dotsRuntime.debugToggleAttract = null;
      dotsRuntime.debugSetSampleMode = null;
      dotsRuntime.attractHold = false;
      const eng = engineRef.current;
      if (eng) {
        scene.remove(eng.points.mesh);
        eng.points.dispose();
        eng.sim.dispose();
        eng.formation.dispose();
        engineRef.current = null;
      }
      document.documentElement.removeAttribute("data-v4-gl");
    };
  }, [tier, gl, scene]);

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
      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;
      s.pointerType = e.pointerType;
      s.attractActive = false;

      v4Signal.pointer.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
      v4Signal.pointer.y = -(e.clientY / Math.max(1, innerHeight)) * 2 + 1;
      v4Signal.pointer.active = true;
    };

    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      s.lastClientX = e.clientX;
      s.lastClientY = e.clientY;
      if (e.pointerType === "touch") {
        v4Signal.pointer.x = (e.clientX / Math.max(1, innerWidth)) * 2 - 1;
        v4Signal.pointer.y = -(e.clientY / Math.max(1, innerHeight)) * 2 + 1;
        v4Signal.pointer.active = true;
        // Cancel pending hold-to-attract if user is scrolling with touch.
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
      dotsRuntime.attractHold = s.debugAttract;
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
        }
      }
    };

    const onCancel = () => {
      s.isDown = false;
      s.attractActive = false;
      dotsRuntime.attractHold = s.debugAttract;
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

    const heroEl = document.querySelector('[data-stage="hero"]');
    const box = heroEl ? elementToWorld(heroEl) : null;
    const onScreen = box ? box.onScreen : true;
    stageState.activeVisible = onScreen;
    eng.points.mesh.visible = onScreen;

    if (!s.glMarked) {
      s.glMarked = true;
      document.documentElement.setAttribute("data-v4-gl", "");
      useV4.getState().finishTask("scene");
    }

    if (!onScreen) return;

    if (box) {
      s.lastAnchor.x = box.x;
      s.lastAnchor.y = box.y;
      s.lastAnchor.width = Math.max(0.5, box.width);
      s.lastAnchor.height = Math.max(0.5, box.height);
    }

    const v4 = useV4.getState();
    if (v4.intro === "live") {
      s.reveal = Math.min(1, s.reveal + dt / (s.reducedMotion ? 0.3 : 0.85));
    }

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

    const wantAttract = !s.reducedMotion && (s.attractActive || s.debugAttract);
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

    const attractPos =
      s.debugAttract && !s.attractActive
        ? s.lastAnchor
        : { x: pointerWorldX, y: pointerWorldY };

    eng.sim.step({
      dt,
      time: s.time,
      anchor: s.lastAnchor,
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
      morph: 0,
      reducedMotion: s.reducedMotion,
    });

    const easedReveal = 1 - Math.pow(1 - s.reveal, 3);
    eng.points.update(
      gl,
      camera,
      eng.sim.positionTexture,
      eng.sim.velocityTexture,
      eng.tierSpec,
      0,
      easedReveal,
      s.lastAnchor.width,
      s.attractBlend,
      1,
    );
  });

  return null;
}
