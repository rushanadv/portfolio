"use client";

import { useEffect } from "react";
import { advance, Canvas, useThree } from "@react-three/fiber";
import { MathUtils, PerspectiveCamera } from "three";
import { onScrollFrame } from "@/lib/lenis";
import { Portrait } from "./Portrait";
import { Glass } from "./Glass";
import { useV4 } from "@/lib/v4/store";
import { cameraZ, stageState, stationFor } from "./stageState";

const fov = 30;

/** Renders once per frame after Lenis moves the page, and keeps view maths current. */
function Driver() {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  useEffect(() => {
    const height = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * cameraZ;
    stageState.view.set(height * (size.width / size.height), height);
    stageState.unit = height / size.height;
  }, [camera, size]);
  useEffect(
    () =>
      onScrollFrame((seconds) => {
        if (document.hidden) return;
        // Sleep while nothing is drawn, but wake when the section needs a new form.
        const v4 = useV4.getState();
        const wanted = v4.intro === "live" ? stationFor(v4.section) : "scatter";
        const idle =
          !stageState.glassBusy &&
          !stageState.portraitVisible &&
          wanted === stageState.station;
        if (idle) return;
        advance(seconds * 1000);
      }),
    [],
  );
  return null;
}

export default function StageCanvas({ light }: { light: boolean }) {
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
        <Driver />
        <Glass light={light} />
        <Portrait />
      </Canvas>
    </div>
  );
}
