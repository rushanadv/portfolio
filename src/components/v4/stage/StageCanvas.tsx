"use client";

import { useEffect, useRef, useState } from "react";
import { advance, Canvas, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera } from "three";
import { DotsStage } from "@/components/dots/DotsStage";
import { dotsRuntime } from "@/lib/dots/config";
import { DOTS_TIERS, type DotsTier } from "@/lib/dots/tiers";
import { onScrollFrame } from "@/lib/lenis";
import { useV4 } from "@/lib/v4/store";
import { cameraZ, stageFov, stageState } from "./stageState";

/** Drives R3F once per Lenis/GSAP frame and monitors FPS for adaptive tier downgrade. */
function Driver({
  tier,
  tierLocked,
  contextLost,
  onDowngrade,
}: {
  tier: DotsTier;
  tierLocked: boolean;
  contextLost: boolean;
  onDowngrade: () => void;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const perf = useRef({
    frames: 0,
    windowStart: performance.now(),
    downgraded: false,
    wasPaused: false,
  });

  useEffect(() => {
    perf.current.frames = 0;
    perf.current.windowStart = performance.now();
    perf.current.downgraded = false;
    dotsRuntime.renderPins = true;
  }, [tier]);

  useEffect(() => {
    const height = 2 * Math.tan(MathUtils.degToRad(stageFov / 2)) * cameraZ;
    stageState.view.set(height * (size.width / size.height), height);
    stageState.unit = height / size.height;
  }, [camera, size]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        perf.current.wasPaused = true;
      } else {
        perf.current.frames = 0;
        perf.current.windowStart = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(
    () =>
      onScrollFrame((seconds) => {
        const p = perf.current;
        const now = performance.now();
        if (
          document.hidden ||
          !stageState.canvasInView ||
          contextLost ||
          p.downgraded
        ) {
          p.wasPaused = true;
          return;
        }

        advance(seconds * 1000);

        const v4 = useV4.getState();
        if (v4.intro !== "live" || !stageState.activeVisible || p.wasPaused) {
          p.wasPaused = false;
          p.frames = 0;
          p.windowStart = now;
          return;
        }

        p.frames++;
        const elapsed = now - p.windowStart;
        if (elapsed >= 2000) {
          const fps = (p.frames * 1000) / elapsed;
          dotsRuntime.fps = Math.round(fps);
          if (
            !tierLocked &&
            tier === "low" &&
            fps < 55 &&
            dotsRuntime.slabCount > 0
          ) {
            dotsRuntime.renderPins = false;
            p.frames = 0;
            p.windowStart = now;
            return;
          }
          if (!tierLocked && fps < 45) {
            p.downgraded = true;
            onDowngrade();
            return;
          }
          p.frames = 0;
          p.windowStart = now;
        }
      }),
    [tier, tierLocked, contextLost, onDowngrade],
  );

  return null;
}

export default function StageCanvas({
  tier,
  tierLocked = false,
  onDowngrade,
  onFallback2d,
}: {
  tier: DotsTier;
  tierLocked?: boolean;
  onDowngrade: () => void;
  onFallback2d: () => void;
}) {
  const tierSpec = DOTS_TIERS[tier];
  const containerRef = useRef<HTMLDivElement>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [contextKey, setContextKey] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          stageState.canvasInView = entry.isIntersecting;
        }
      },
      { threshold: 0 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stageState.canvasInView = true;
    };
  }, []);

  useEffect(() => () => cleanupRef.current?.(), []);

  return (
    <div ref={containerRef} className="v4-canvas" aria-hidden="true">
      <Canvas
        frameloop="never"
        dpr={tierSpec.dpr}
        camera={{
          fov: stageFov,
          position: [0, 0, cameraZ],
          near: 0.1,
          far: 120,
        }}
        gl={{
          alpha: true,
          antialias: false,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          cleanupRef.current?.();
          const canvas = gl.domElement;
          let recoverTimer = 0;
          const onLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
            document.documentElement.removeAttribute("data-v4-gl");
            window.clearTimeout(recoverTimer);
            recoverTimer = window.setTimeout(onFallback2d, 3500);
          };
          const onRestored = () => {
            window.clearTimeout(recoverTimer);
            setContextLost(false);
            setContextKey((k) => k + 1);
          };
          canvas.addEventListener("webglcontextlost", onLost);
          canvas.addEventListener("webglcontextrestored", onRestored);
          cleanupRef.current = () => {
            window.clearTimeout(recoverTimer);
            canvas.removeEventListener("webglcontextlost", onLost);
            canvas.removeEventListener("webglcontextrestored", onRestored);
          };
        }}
      >
        <Driver
          tier={tier}
          tierLocked={tierLocked}
          contextLost={contextLost}
          onDowngrade={onDowngrade}
        />
        {!contextLost && (
          <DotsStage key={contextKey} tier={tier} onFallback2d={onFallback2d} />
        )}
      </Canvas>
    </div>
  );
}
