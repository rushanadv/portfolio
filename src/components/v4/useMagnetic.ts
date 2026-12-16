"use client";

import { useEffect, useRef } from "react";

/**
 * Gently pulls an element (and an optional `[data-magnetic-label]` child)
 * toward a fine pointer within ~80px, clamped to `maxOffset` (~10px),
 * then springs back with `--ease`. Disabled for coarse pointers & reduced motion.
 */
export function useMagnetic<T extends HTMLElement>(
  maxOffset = 10,
  radius = 80,
) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (
      !matchMedia("(pointer: fine)").matches ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let active = false;
    const label = el.querySelector<HTMLElement>("[data-magnetic-label]");

    const reset = () => {
      if (!active) return;
      active = false;
      el.style.transition = "transform 0.55s var(--ease)";
      el.style.transform = "";
      if (label) {
        label.style.transition = "transform 0.55s var(--ease)";
        label.style.transform = "";
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const reachX = rect.width / 2 + radius;
      const reachY = rect.height / 2 + radius;

      if (Math.abs(dx) <= reachX && Math.abs(dy) <= reachY) {
        const dist = Math.hypot(dx / reachX, dy / reachY);
        if (dist <= 1.05) {
          active = true;
          const x = Math.max(
            -maxOffset,
            Math.min(maxOffset, (dx / reachX) * maxOffset),
          );
          const y = Math.max(
            -maxOffset,
            Math.min(maxOffset, (dy / reachY) * maxOffset),
          );
          el.style.transition = "transform 0.16s var(--ease)";
          el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
          if (label) {
            label.style.transition = "transform 0.16s var(--ease)";
            label.style.transform = `translate3d(${(x * 0.35).toFixed(2)}px, ${(y * 0.35).toFixed(2)}px, 0)`;
          }
          return;
        }
      }
      reset();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", reset);
      el.style.transform = "";
      el.style.transition = "";
      if (label) {
        label.style.transform = "";
        label.style.transition = "";
      }
    };
  }, [maxOffset, radius]);

  return ref;
}
