"use client";

import { useEffect } from "react";
import { gsap } from "@/lib/gsap";

const selector = "[data-v4-scramble]";
const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const duration = 320;
const frameInterval = 32;

export function HoverScramble() {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const active = new Map<
      HTMLElement,
      { ink: HTMLElement; source: string[]; start: number }
    >();
    let lastFrame = 0;

    function remove(label: HTMLElement, ink: HTMLElement) {
      ink.textContent = "";
      delete label.dataset.scrambling;
      active.delete(label);
    }

    function clear() {
      for (const [label, { ink }] of active) remove(label, ink);
      gsap.ticker.remove(tick);
    }

    function tick() {
      const time = performance.now();
      if (time - lastFrame < frameInterval) return;
      lastFrame = time;

      for (const [label, { ink, source, start }] of active) {
        const progress = Math.min(1, (time - start) / duration);
        if (progress === 1 || !label.isConnected) {
          remove(label, ink);
          continue;
        }
        const step = Math.floor((time - start) / frameInterval);
        const settled = Math.floor(progress * source.length);
        ink.textContent = source
          .map((letter, i) =>
            i < settled || !/\p{L}/u.test(letter)
              ? letter
              : characters[(step * 11 + i * 17) % characters.length],
          )
          .join("");
        label.dataset.scrambling = "";
      }
      if (!active.size) gsap.ticker.remove(tick);
    }

    const enter = (event: PointerEvent) => {
      if (
        event.pointerType !== "mouse" ||
        !fine.matches ||
        calm.matches ||
        document.hidden
      )
        return;
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(selector)
          : null;
      if (
        !target ||
        active.has(target) ||
        (event.relatedTarget instanceof Node &&
          target.contains(event.relatedTarget))
      )
        return;
      const ink = target.querySelector<HTMLElement>("[data-scramble-ink]");
      const source = target.querySelector(
        "[data-scramble-baseline]",
      )?.textContent;
      if (!ink || !source) return;
      const first = active.size === 0;
      active.set(target, {
        ink,
        source: Array.from(source),
        start: performance.now(),
      });
      if (first) gsap.ticker.add(tick);
    };

    document.addEventListener("pointerover", enter);
    document.addEventListener("visibilitychange", clear);
    calm.addEventListener("change", clear);
    return () => {
      clear();
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("visibilitychange", clear);
      calm.removeEventListener("change", clear);
    };
  }, []);

  return null;
}
