"use client";

import { useSiteStore } from "@/store/useSiteStore";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { AvatarAsset } from "@/lib/avatarAssets";
import type { ContributionCalendar } from "@/lib/contributionData";
import { markSceneFallback } from "@/lib/bootPreload";
import { getGpuTier, type GpuTier } from "@/lib/gpuTier";
import { portraitTransition } from "@/lib/portraitTransition";
import { SignalFallback } from "./SignalFallback";

const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: SignalFallback,
});
const Canvas2D = dynamic(() => import("./Canvas2D"), {
  ssr: false,
  loading: SignalFallback,
});

export function SceneMount({
  avatarAssets,
  calendar,
}: {
  avatarAssets: AvatarAsset[];
  calendar: ContributionCalendar | null;
}) {
  const [tier, setTier] = useState<GpuTier | null>(null);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = matchMedia("(max-width: 767px), (pointer: coarse)");
    let revision = 0;
    let timer = 0;
    function update() {
      const current = ++revision;
      clearTimeout(timer);
      if (reduced.matches) {
        setTier("static");
        markSceneFallback();
        return;
      }
      // Paint the HTML boot screen before loading or compiling a renderer.
      timer = window.setTimeout(
        () => {
          void getGpuTier().then((result) => {
            if (current !== revision) return;
            setTier(result);
            if (result === "static") markSceneFallback();
          });
        },
        mobile.matches ? 100 : 750,
      );
    }
    update();
    reduced.addEventListener("change", update);
    mobile.addEventListener("change", update);
    return () => {
      revision++;
      clearTimeout(timer);
      reduced.removeEventListener("change", update);
      mobile.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const refresh = () => {
      portraitTransition.enabled =
        (tier === "high" || tier === "mid") && !useSiteStore.getState().noFlash;
      root.toggleAttribute(
        "data-portrait-transition",
        portraitTransition.enabled,
      );
      window.dispatchEvent(new Event("signal-motion-tier"));
    };
    refresh();
    const unsubscribe = useSiteStore.subscribe((state, before) => {
      if (state.noFlash !== before.noFlash) refresh();
    });
    return () => {
      unsubscribe();
      portraitTransition.enabled = false;
      root.removeAttribute("data-portrait-transition");
    };
  }, [tier]);

  if (tier === "static") return null;
  if (tier === "2d") return <Canvas2D />;
  if (tier === "mid" || tier === "high")
    return (
      <Scene
        avatarAssets={avatarAssets}
        light={tier === "mid"}
        calendar={calendar}
      />
    );
  return <SignalFallback />;
}
