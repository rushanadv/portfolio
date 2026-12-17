"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { dotsRuntime } from "@/lib/dots/config";
import { downgradeTier, isDotsTier } from "@/lib/dots/tiers";
import { getGpuTier, type GpuTier } from "@/lib/gpuTier";
import { useV4 } from "@/lib/v4/store";

const DotsDebug = dynamic(
  () =>
    import("@/components/dots/DotsDebug").then((module) => module.DotsDebug),
  { ssr: false },
);

const StageCanvas = dynamic(() => import("./stage/StageCanvas"), {
  ssr: false,
});

/** Fixed backdrop (guide rings), bone inversion layer, and WebGL particle stage. */
export function Stage() {
  const [tier, setTier] = useState<GpuTier | null>(null);
  const live = useV4((state) => state.intro === "live");
  const [debug, setDebug] = useState(false);
  const [tierLocked, setTierLocked] = useState(false);

  useEffect(() => {
    const store = useV4.getState();
    store.addTask("scene");
    let live = true;

    const params = new URLSearchParams(window.location.search);
    const paramTier = params.get("tier");
    setDebug(params.get("dots") === "debug");
    if (
      params.get("dots") === "debug" &&
      (paramTier === "2d" || isDotsTier(paramTier))
    ) {
      setTierLocked(true);
      setTier(paramTier);
      dotsRuntime.tier = paramTier;
      if (paramTier === "2d") dotsRuntime.count = 0;
      if (paramTier === "2d") {
        document.documentElement.removeAttribute("data-v4-gl");
        useV4.getState().finishTask("scene");
      }
      return;
    }

    void getGpuTier().then((result) => {
      if (!live) return;
      setTier(result);
      dotsRuntime.tier = result;
      if (result === "2d") dotsRuntime.count = 0;
      if (result === "2d") {
        document.documentElement.removeAttribute("data-v4-gl");
        useV4.getState().finishTask("scene");
      }
    });

    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    dotsRuntime.debugSetTier = (next) => {
      setTierLocked(true);
      setTier(next);
      dotsRuntime.tier = next;
      if (next === "2d") {
        dotsRuntime.count = 0;
        document.documentElement.removeAttribute("data-v4-gl");
        useV4.getState().finishTask("scene");
      }
    };
    return () => {
      dotsRuntime.debugSetTier = null;
    };
  }, []);

  const handleFallback2d = useCallback(() => {
    document.documentElement.removeAttribute("data-v4-gl");
    useV4.getState().finishTask("scene");
    dotsRuntime.tier = "2d";
    dotsRuntime.count = 0;
    setTier("2d");
  }, []);

  const handleDowngrade = useCallback(() => {
    setTier((prev) => {
      if (!prev || prev === "2d") return "2d";
      const next = downgradeTier(prev);
      dotsRuntime.tier = next;
      if (next === "2d") {
        document.documentElement.removeAttribute("data-v4-gl");
        useV4.getState().finishTask("scene");
        dotsRuntime.tier = "2d";
        dotsRuntime.count = 0;
      }
      return next;
    });
  }, []);

  const hasWebGL = isDotsTier(tier);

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
      <div className="v4-backdrop-light" aria-hidden="true">
        <div className="v4-spotlight-disc" />
      </div>
      {hasWebGL && (
        <StageCanvas
          tier={tier}
          tierLocked={tierLocked}
          onDowngrade={handleDowngrade}
          onFallback2d={handleFallback2d}
        />
      )}
      {debug && live && <DotsDebug />}
    </>
  );
}
