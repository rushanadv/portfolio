"use client";

import { useEffect, useRef } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { useSiteStore } from "@/store/useSiteStore";

export function FightMonitorMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  const live = useSiteStore((state) => state.introState === "live");
  const noFlash = useSiteStore((state) => state.noFlash);

  useEffect(() => {
    const screen = marker.current?.parentElement;
    const glass = screen?.querySelector("video");
    const noise = screen?.querySelector("[data-fight-noise]");
    if (!screen || !glass || !noise || !live || noFlash) return;

    registerScrollTrigger();
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      let lastGlitch = -Infinity;
      const power = gsap.fromTo(
        glass,
        { opacity: 0.65, scaleY: 0.04 },
        {
          opacity: 1,
          scaleY: 1,
          duration: 0.46,
          ease: "expo.out",
          paused: true,
          immediateRender: false,
          clearProps: "opacity,transform",
        },
      );
      const glitch = gsap.fromTo(
        noise,
        { opacity: 0.42, yPercent: -60 },
        {
          opacity: 0,
          yPercent: 60,
          duration: 0.22,
          ease: "power2.out",
          paused: true,
          immediateRender: false,
        },
      );
      const stop = () => {
        if (power.isActive()) power.progress(1).pause();
        if (glitch.isActive()) glitch.progress(1).pause();
      };
      const trigger = ScrollTrigger.create({
        trigger: screen,
        start: "top 82%",
        end: "bottom top",
        onEnter: () => {
          if (!power.progress() && !document.hidden) power.play();
        },
        onLeave: stop,
        onLeaveBack: stop,
      });
      const onHover = (event: PointerEvent) => {
        const now = performance.now();
        if (
          event.pointerType !== "mouse" ||
          !trigger.isActive ||
          now - lastGlitch < 420
        )
          return;
        lastGlitch = now;
        glitch.restart();
      };
      const onVisibility = () => {
        if (document.hidden) stop();
      };
      screen.addEventListener("pointerenter", onHover);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        trigger.kill();
        screen.removeEventListener("pointerenter", onHover);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    });
    return () => media.revert();
  }, [live, noFlash]);

  return <span hidden ref={marker} />;
}
