"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { getGpuTier, type GpuTier } from "@/lib/gpuTier";
import { useV4 } from "@/lib/v4/store";

const StageCanvas = dynamic(() => import("./stage/StageCanvas"), {
  ssr: false,
});

/** Fixed backdrop (guide rings), bone inversion layer, and WebGL / static still stage. */
export function Stage() {
  const [tier, setTier] = useState<GpuTier | null>(null);
  useEffect(() => {
    const store = useV4.getState();
    store.addTask("scene");
    let live = true;
    void getGpuTier().then((result) => {
      if (!live) return;
      setTier(result);
      if (result !== "mobile" && result !== "mid" && result !== "high")
        useV4.getState().finishTask("scene");
    });
    return () => {
      live = false;
    };
  }, []);

  const handleDowngrade = useCallback(() => {
    document.documentElement.removeAttribute("data-v4-gl");
    useV4.getState().finishTask("scene");
    setTier("2d");
  }, []);

  const hasWebGL = tier === "mobile" || tier === "mid" || tier === "high";

  return (
    <>
      <div className="v4-backdrop" aria-hidden="true">
        <svg viewBox="-50 -50 100 100" preserveAspectRatio="xMidYMid slice">
          <circle r="17" />
          <circle r="29" />
          <circle r="44" />
          {[
            [-29, 0],
            [29, 0],
            [0, -29],
            [0, 29],
          ].map(([x, y]) => (
            <path
              key={`${x}${y}`}
              d={`M${x - 1.1} ${y}h2.2M${x} ${y - 1.1}v2.2`}
            />
          ))}
        </svg>
      </div>
      <div className="v4-backdrop-light" aria-hidden="true" />
      {tier === "2d" && (
        <div className="v4-stage-still" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/sculpture-still.webp" alt="" decoding="async" />
        </div>
      )}
      {hasWebGL && <StageCanvas tier={tier} onDowngrade={handleDowngrade} />}
    </>
  );
}
