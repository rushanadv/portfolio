"use client";

import { useEffect, useRef } from "react";
import { setScrollWhoosh } from "@/lib/audio";
import { fxConfig } from "@/lib/fxConfig";
import { gsap } from "@/lib/gsap";
import { useSiteStore } from "@/store/useSiteStore";
import styles from "./scroll-velocity-glitch.module.css";

export function ScrollVelocityGlitch() {
  const overlay = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = overlay.current;
    if (!node || !fxConfig.scrollGlitch) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const config = fxConfig.scrollGlitchTuning;
    let y = window.scrollY;
    let strength = 0;
    let allowed = false;
    let written = -1;

    const paint = () => {
      const frame = Math.round(strength * 32);
      if (written === frame) return;
      written = frame;
      node.style.opacity = String(frame / 32);
      node.style.setProperty(
        "--rgb-offset",
        `${(frame / 32) * config.maxSplitPx}px`,
      );
    };

    const refresh = () => {
      allowed =
        !document.hidden &&
        !motion.matches &&
        Boolean(document.querySelector('[data-gpu-tier="high"]'));
      y = window.scrollY;
      strength = 0;
      paint();
      setScrollWhoosh(0);
    };

    // The renderer mounts asynchronously after the tier decision.
    const renderer = new MutationObserver((records) => {
      for (const record of records) {
        for (const added of record.addedNodes) {
          if (
            added instanceof Element &&
            added.matches(".scene[data-gpu-tier]")
          ) {
            refresh();
            return;
          }
        }
      }
    });
    if (node.parentElement)
      renderer.observe(node.parentElement, { childList: true });

    const tick = (_time: number, elapsedMs: number) => {
      if (!allowed) return;
      const current = window.scrollY;
      const distance = Math.abs(current - y);
      y = current;
      const state = useSiteStore.getState();
      const dt = Math.max(0.001, elapsedMs / 1000);
      const speed = distance / dt;
      const target =
        state.introState === "live" &&
        !state.noFlash &&
        !document.documentElement.hasAttribute("data-destruct-eye")
          ? gsap.utils.clamp(
              0,
              1,
              (speed - config.startSpeed) /
                (config.fullSpeed - config.startSpeed),
            )
          : 0;
      if (
        state.noFlash ||
        state.introState !== "live" ||
        document.documentElement.hasAttribute("data-destruct-eye")
      )
        strength = 0;
      else if (target > strength)
        strength += (target - strength) * (1 - Math.exp(-dt * 23));
      else strength = Math.max(target, strength - dt / config.releaseSeconds);
      paint();
      setScrollWhoosh(strength);
    };

    refresh();
    gsap.ticker.add(tick);
    window.addEventListener("signal-motion-tier", refresh);
    document.addEventListener("visibilitychange", refresh);
    motion.addEventListener("change", refresh);
    return () => {
      renderer.disconnect();
      gsap.ticker.remove(tick);
      window.removeEventListener("signal-motion-tier", refresh);
      document.removeEventListener("visibilitychange", refresh);
      motion.removeEventListener("change", refresh);
      setScrollWhoosh(0);
    };
  }, []);

  return fxConfig.scrollGlitch ? (
    <div
      ref={overlay}
      className={styles.overlay}
      data-scroll-glitch=""
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
    </div>
  ) : null;
}
