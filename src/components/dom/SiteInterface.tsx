"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { registerScrollTrigger } from "@/lib/gsap";
import { startChoreography } from "@/lib/scrollChoreography";
import type { AvatarAsset } from "@/lib/avatarAssets";
import { isTheme } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { Gate } from "./Gate";
import { Hud } from "./Hud";
import { Cursor } from "./Cursor";
import { SignalFallback } from "@/components/canvas/SignalFallback";

const Scene = dynamic(() => import("@/components/canvas/Scene"), {
  ssr: false,
  loading: SignalFallback,
});

export function SiteInterface({
  githubStatus,
  avatarAssets,
}: {
  githubStatus: string;
  avatarAssets: AvatarAsset[];
}) {
  useEffect(() => {
    try {
      const stored = localStorage.getItem("signal-theme");
      if (isTheme(stored)) useSiteStore.getState().setTheme(stored);
    } catch {
      // The default theme remains available.
    }
    registerScrollTrigger();
    return startChoreography();
  }, []);

  return (
    <>
      <Scene avatarAssets={avatarAssets} />
      <div className="crt-overlay" aria-hidden="true" />
      <Gate githubStatus={githubStatus} />
      <Hud />
      <Cursor />
    </>
  );
}
