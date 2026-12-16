"use client";

import { useEffect } from "react";
import { registerScrollTrigger } from "@/lib/gsap";
import { startSignalIdle } from "@/lib/signalIdle";
import { startChoreography } from "@/lib/scrollChoreography";
import type { AvatarAsset } from "@/lib/avatarAssets";
import type { ContributionCalendar } from "@/lib/contributionData";
import { isTheme } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { Gate } from "../intro/Gate";
import { ScrollVelocityGlitch } from "../fx/ScrollVelocityGlitch";
import { Hud } from "./Hud";
import { Cursor } from "../fx/Cursor";
import { CursorTag } from "../fx/CursorTag";
import { HoverScramble } from "../fx/HoverScramble";
import { TypeRain } from "../fx/TypeRain";
import { CommandPalette } from "@/components/fx/CommandPalette";
import { SectionFlow } from "./SectionFlow";
import { ConsoleSignature } from "../fx/ConsoleSignature";
import { Screensaver } from "../fx/Screensaver";
import { TerminalShortcuts } from "./TerminalShortcuts";
import { SignalHotspots } from "@/components/fx/SignalHotspots";
import { SceneMount } from "@/components/canvas/SceneMount";

export function SiteInterface({
  githubStatus,
  avatarAssets,
  calendar,
}: {
  githubStatus: string;
  avatarAssets: AvatarAsset[];
  calendar: ContributionCalendar | null;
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
    const stopChoreography = startChoreography();
    const idle = startSignalIdle(
      () => useSiteStore.getState().introState === "live",
    );
    const unsubscribe = useSiteStore.subscribe((state, previous) => {
      if (state.introState !== previous.introState) idle.restart();
    });
    return () => {
      unsubscribe();
      idle.destroy();
      stopChoreography?.();
    };
  }, []);

  return (
    <>
      <SceneMount avatarAssets={avatarAssets} calendar={calendar} />
      <SignalHotspots />
      <div className="crt-overlay" aria-hidden="true" />
      <Gate githubStatus={githubStatus} />
      <ScrollVelocityGlitch />
      <Hud />
      <Cursor />
      <CursorTag />
      <HoverScramble />
      <TypeRain />
      <CommandPalette />
      <SectionFlow hasTerrain={Boolean(calendar)} />
      <ConsoleSignature />
      <Screensaver />
      <TerminalShortcuts />
    </>
  );
}
