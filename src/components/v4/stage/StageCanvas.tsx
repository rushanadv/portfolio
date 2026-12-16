"use client";

import { useEffect, useRef } from "react";
import { advance, Canvas, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera } from "three";
import { onScrollFrame } from "@/lib/lenis";
import { useV4 } from "@/lib/v4/store";
import { Glass } from "./Glass";
import { Portrait } from "./Portrait";
import { cameraZ, stageState, stationFor } from "./stageState";

const fov = 30;

/** Renders once per frame after Lenis moves the page, and guards mobile FPS. */
function Driver({
  mobile,
  onDowngrade,
}: {
  mobile: boolean;
  onDowngrade: () => void;
}) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const perf = useRef({
    mountedAt: performance.now(),
    firstDrawn: false,
    frames: 0,
    windowStart: 0,
    downgraded: false,
  });

  useEffect(() => {
    const height = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * cameraZ;
    stageState.view.set(height * (size.width / size.height), height);
    stageState.unit = height / size.height;
  }, [camera, size]);

  useEffect(
    () =>
      onScrollFrame((seconds) => {
        if (document.hidden || perf.current.downgraded) return;
        const p = perf.current;
        const now = performance.now();
        if (mobile && !p.firstDrawn && now - p.mountedAt > 1200) {
          p.downgraded = true;
          onDowngrade();
          return;
        }
        const v4 = useV4.getState();
        const wanted =
          v4.intro === "live" ? stationFor(v4.section, mobile) : "scatter";
        const idle =
          !stageState.glassBusy &&
          !stageState.portraitVisible &&
          wanted === stageState.station;
        if (idle) {
          p.frames = 0;
          p.windowStart = now;
          return;
        }
        advance(seconds * 1000);
        if (!p.firstDrawn) {
          p.firstDrawn = true;
          p.windowStart = now;
          if (mobile && now - p.mountedAt > 1200) {
            p.downgraded = true;
            onDowngrade();
            return;
          }
        } else if (mobile && v4.intro === "live") {
          p.frames++;
          const elapsed = now - p.windowStart;
          if (p.frames >= 28 && elapsed > 450) {
            const fps = (p.frames * 1000) / elapsed;
            if (fps < 50) {
              p.downgraded = true;
              onDowngrade();
              return;
            }
            p.frames = 0;
            p.windowStart = now;
          }
        }
      }),
    [mobile, onDowngrade],
  );
  return null;
}

export default function StageCanvas({
  tier,
  onDowngrade,
}: {
  tier: "mobile" | "mid" | "high";
  onDowngrade: () => void;
}) {
  const light = tier === "mid" || tier === "mobile";
  const mobile = tier === "mobile";
  return (
    <div className="v4-canvas" aria-hidden="true">
      <Canvas
        frameloop="never"
        dpr={light ? [1, 1.5] : [1, 2]}
        camera={{ fov, position: [0, 0, cameraZ], near: 0.1, far: 120 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <Driver mobile={mobile} onDowngrade={onDowngrade} />
        <Glass light={light} mobile={mobile} />
        <Portrait staticHover={mobile} />
      </Canvas>
    </div>
  );
}
