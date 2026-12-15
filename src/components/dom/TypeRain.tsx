"use client";

import { useEffect } from "react";
import { gsap } from "@/lib/gsap";
import { playSound } from "@/lib/audio";
import { useSiteStore } from "@/store/useSiteStore";

const limit = 40;

/**
 * "Everything here is made of text, because I write it": visitors can write too.
 * Typing anywhere (outside inputs) drops the letter at the cursor, where it pops,
 * falls with gravity and fades. Never prevents default, so shortcuts keep working.
 */
export function TypeRain() {
  const live = useSiteStore((state) => state.introState === "live");

  useEffect(() => {
    if (!live || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pointer = { x: innerWidth / 2, y: innerHeight / 2 };
    const letters: {
      el: HTMLSpanElement;
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      vr: number;
      born: number;
    }[] = [];
    const layer = document.createElement("div");
    layer.className = "type-rain";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);

    const move = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    const key = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat)
        return;
      if (event.key.length !== 1 || event.key === " ") return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          "input, textarea, select, [contenteditable], dialog[open]",
        ) ||
        document.querySelector("dialog[open]")
      )
        return;
      if (letters.length >= limit) letters.shift()?.el.remove();
      const el = document.createElement("span");
      el.textContent = event.key;
      layer.append(el);
      const letter = {
        el,
        x: pointer.x,
        y: pointer.y,
        vx: (Math.random() - 0.5) * 5,
        vy: -5 - Math.random() * 3,
        r: (Math.random() - 0.5) * 30,
        vr: (Math.random() - 0.5) * 8,
        born: performance.now(),
      };
      letters.push(letter);
      playSound("key-tick", undefined, 0.85 + Math.random() * 0.4);
    };

    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(2, (now - last) / 16.7);
      last = now;
      if (!letters.length) return;
      for (let i = letters.length - 1; i >= 0; i -= 1) {
        const l = letters[i];
        l.vy += 0.2 * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.r += l.vr * dt;
        // Bounce once off the bottom bar instead of vanishing through it.
        const floor = innerHeight - 70;
        if (l.y > floor && l.vy > 0) {
          l.y = floor;
          l.vy *= -0.45;
          l.vx *= 0.7;
          l.vr *= 0.5;
        }
        const age = (now - l.born) / 1000;
        const fade = Math.max(0, 1 - Math.max(0, age - 2.2) / 0.9);
        l.el.style.transform = `translate(${l.x}px, ${l.y}px) translate(-50%, -50%) rotate(${l.r}deg)`;
        l.el.style.opacity = String(fade);
        if (fade <= 0) {
          l.el.remove();
          letters.splice(i, 1);
        }
      }
    };
    gsap.ticker.add(tick);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("keydown", key);
      layer.remove();
    };
  }, [live]);

  return null;
}
