"use client";

import { useEffect } from "react";
import { registerScrollTrigger } from "@/lib/gsap";
import { startChoreography } from "@/lib/scrollChoreography";
import type { AvatarAsset } from "@/lib/avatarAssets";
import { isTheme } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { Gate } from "./Gate";
import { ScrollVelocityGlitch } from "./ScrollVelocityGlitch";
import { Hud } from "./Hud";
import { Cursor } from "./Cursor";
import { SectionFlow } from "./SectionFlow";
import { ConsoleSignature } from "./ConsoleSignature";
import { Screensaver } from "./Screensaver";
import { TerminalShortcuts } from "./TerminalShortcuts";
import { SceneMount } from "@/components/canvas/SceneMount";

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
      useSiteStore
        .getState()
        .setNoFlash(localStorage.getItem("signal-no-flash") === "1");
      if (isTheme(stored)) useSiteStore.getState().setTheme(stored);
    } catch {
      // The default theme remains available.
    }
    registerScrollTrigger();
    return startChoreography();
  }, []);

  return (
    <>
      <SceneMount avatarAssets={avatarAssets} />
      <div className="crt-overlay" aria-hidden="true" />
      <Gate githubStatus={githubStatus} />
      <ScrollVelocityGlitch />
      <Hud />
      <Cursor />
      <SectionFlow />
      <ConsoleSignature />
      <Screensaver />
      <TerminalShortcuts />
    </>
  );
}
