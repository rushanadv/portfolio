"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { site } from "@/content/site";
import { preloadCrtAudio } from "./audio";

type BootAsset = "mono" | "display" | "audio" | "scene" | "portrait";
type AssetStatus = "ready" | "fallback";
type AssetResults = Partial<Record<BootAsset, AssetStatus>>;

const useAssetResults = create<AssetResults>(() => ({}));

const bootAssets: BootAsset[] = ["mono", "display", "audio", "scene"];
if (site.portraitImage) bootAssets.push("portrait");

export function finishBootAsset(
  asset: BootAsset,
  status: AssetStatus = "ready",
) {
  if (useAssetResults.getState()[asset] !== status) {
    useAssetResults.setState({ [asset]: status });
  }
}

export function markSceneFallback() {
  finishBootAsset("scene", "fallback");
  if (site.portraitImage) finishBootAsset("portrait", "fallback");
}

export function useBootProgress() {
  const results = useAssetResults();
  const settled = bootAssets.filter((asset) => results[asset]).length;
  const fallbacks = bootAssets.filter(
    (asset) => results[asset] === "fallback",
  ).length;
  return { settled, total: bootAssets.length, fallbacks };
}

export function useBootPreload(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const css = getComputedStyle(document.documentElement);
    const fonts = [
      ["mono", css.getPropertyValue("--font-jetbrains")],
      ["display", css.getPropertyValue("--font-display")],
    ] as const;
    for (const [asset, family] of fonts) {
      const primaryFamily = family.split(",")[0].trim();
      document.fonts.load(`400 16px ${primaryFamily}`).then(
        (faces) => finishBootAsset(asset, faces.length ? "ready" : "fallback"),
        () => finishBootAsset(asset, "fallback"),
      );
    }

    preloadCrtAudio().then((source) =>
      finishBootAsset("audio", source ? "ready" : "fallback"),
    );
  }, [enabled]);
}
