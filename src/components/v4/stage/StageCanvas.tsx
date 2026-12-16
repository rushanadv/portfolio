"use client";

import { useEffect, useRef } from "react";
import { advance, Canvas, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera } from "three";
import { DotsStage } from "@/components/dots/DotsStage";
import { dotsRuntime } from "@/lib/dots/config";
import { DOTS_TIERS, type DotsTier } from "@/lib/dots/tiers";
import { onScrollFrame } from "@/lib/lenis";
import { useV4 } from "@/lib/v4/store";
import { cameraZ, stageState } from "./stageState";

const fov = 30;

/** Drives R3F once per Lenis/GSAP frame and monitors FPS for adaptive tier downgrade. */
function Driver({
  tier,
  tierLocked,
  onDowngrade,
}: {
  tier: DotsTier;
  tierLocked: boolean;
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
  }, [tier]);

  useEffect(() => {
    const height = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * cameraZ;
    stageState.view.set(height * (size.width / size.height), height);
    stageState.unit = height / size.height;
  }, [camera, size]);

  useEffect(
    () =>
      onScrollFrame((seconds) => {
        const p = perf.current;
        const now = performance.now();
        if (document.hidden || p.downgraded) {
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
          if (!tierLocked && fps < 45) {
            p.downgraded = true;
            onDowngrade();
            return;
          }
          p.frames = 0;
          p.windowStart = now;
        }
      }),
    [tierLocked, onDowngrade],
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

  return (
    <div className="v4-canvas" aria-hidden="true">
      <Canvas
        frameloop="never"
        dpr={tierSpec.dpr}
        camera={{ fov, position: [0, 0, cameraZ], near: 0.1, far: 120 }}
        gl={{
          alpha: true,
          antialias: false,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
          });
        }}
      >
        <Driver tier={tier} tierLocked={tierLocked} onDowngrade={onDowngrade} />
        <DotsStage tier={tier} onFallback2d={onFallback2d} />
      </Canvas>
    </div>
  );
}
