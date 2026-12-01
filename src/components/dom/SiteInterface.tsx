"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { scrollSignal, startSmoothScroll } from "@/lib/lenis";
import type { AvatarAsset } from "@/lib/avatarAssets";
import { isTheme } from "@/lib/themes";
import { sectionIds, useSiteStore } from "@/store/useSiteStore";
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
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let stopSmooth: (() => void) | undefined;
    const configureScroll = () => {
      stopSmooth?.();
      stopSmooth = reduced.matches ? undefined : startSmoothScroll();
    };
    configureScroll();
    reduced.addEventListener("change", configureScroll);

    const sections = sectionIds.map((id) => document.getElementById(id)!);
    let starts: number[] = [];
    const measure = () => {
      starts = sections.map(
        (section) => section.getBoundingClientRect().top + window.scrollY,
      );
    };
    const update = (trigger: ScrollTrigger) => {
      const position = window.scrollY + window.innerHeight * 0.4;
      const next = starts.findIndex((start) => start > position);
      const index = next === -1 ? sections.length - 1 : Math.max(0, next - 1);
      const fraction =
        index === sections.length - 1
          ? 0
          : gsap.utils.clamp(
              0,
              1,
              (position - starts[index]) / (starts[index + 1] - starts[index]),
            );
      const section = sectionIds[index];
      if (useSiteStore.getState().activeSection !== section)
        useSiteStore.getState().setSection(section);
      // Keep the portrait stable through the first viewport and morph near section boundaries.
      scrollSignal.section =
        index + gsap.utils.clamp(0, 1, (fraction - 0.5) * 2);
      scrollSignal.progress = trigger.progress;
      scrollSignal.velocity = gsap.utils.clamp(
        -1,
        1,
        trigger.getVelocity() / 2000,
      );
    };
    measure();
    const trigger = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: update,
      onRefresh: (self) => {
        measure();
        update(self);
      },
    });
    update(trigger);
    return () => {
      reduced.removeEventListener("change", configureScroll);
      stopSmooth?.();
      trigger.kill();
      Object.assign(scrollSignal, { progress: 0, section: 0, velocity: 0 });
    };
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
