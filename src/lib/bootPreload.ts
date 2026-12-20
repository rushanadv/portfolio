"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { site } from "@/content/site";
import { projectCover } from "./projectMedia";
import {
  preloadBootAudio,
  setBootProgress,
  startBootSoundscape,
} from "./audio";

type BootAsset = "mono" | "display" | "audio" | "scene" | "covers";
type AssetStatus = "ready" | "fallback";
type AssetResults = Partial<Record<BootAsset, AssetStatus>>;

const useAssetResults = create<AssetResults>(() => ({}));

const bootAssets: BootAsset[] = ["mono", "display", "audio", "scene", "covers"];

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
}

export function useBootProgress() {
  const results = useAssetResults();
  const settled = bootAssets.filter((asset) => results[asset]).length;
  const fallbacks = bootAssets.filter(
    (asset) => results[asset] === "fallback",
  ).length;
  return { settled, total: bootAssets.length, fallbacks };
}

export function useBootPreload(enabled: boolean, typed = false) {
  const { settled, total } = useBootProgress();
  useEffect(() => {
    if (enabled) return startBootSoundscape();
  }, [enabled]);
  useEffect(() => {
    if (enabled) setBootProgress(settled / total, typed && settled === total);
  }, [enabled, settled, total, typed]);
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

    let alive = true;
    const timeout = window.setTimeout(
      () => finishBootAsset("covers", "fallback"),
      5500,
    );
    void Promise.allSettled(
      site.projects.slice(0, 4).map((project, index) => {
        const image = new Image();
        image.src = projectCover(project, index);
        return image.decode();
      }),
    ).then((results) => {
      if (!alive) return;
      clearTimeout(timeout);
      finishBootAsset(
        "covers",
        results.every(({ status }) => status === "fulfilled")
          ? "ready"
          : "fallback",
      );
    });

    preloadBootAudio().then((source) =>
      finishBootAsset("audio", source ? "ready" : "fallback"),
    );
    return () => {
      alive = false;
      clearTimeout(timeout);
    };
  }, [enabled]);
}
