"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";
import { music } from "@/lib/sound";

/**
 * A headline whose letters stand up like buildings: a slow wave when nothing
 * happens, the bands of the music when it plays, and taller near the pointer.
 */
export function Skyline({ id, lines }: { id: string; lines: string[] }) {
  const root = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!document.documentElement.classList.contains("exp")) return;
    const element = root.current!;
    const letters = [...element.querySelectorAll<HTMLElement>("i")];
    const heights = letters.map(() => 1);
    let centres: number[] = [];
    let tall = false;
    let visible = false;
    let pointerX = -1e4;
    let pointerY = -1e4;
    const measure = () => {
      const left = element.getBoundingClientRect().left;
      tall = window.innerWidth / window.innerHeight < 0.9;
      centres = letters.map((letter) => {
        const box = letter.getBoundingClientRect();
        return box.left - left + box.width / 2;
      });
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
    };
    const tick = (time: number, delta: number) => {
      if (!visible) return;
      const box = element.getBoundingClientRect();
      const inside =
        1 - Math.min(1, Math.max(0, box.top - pointerY) / (box.height * 3));
      const ease = 1 - Math.exp(-Math.min(delta, 60) * 0.011);
      letters.forEach((letter, i) => {
        const wave = Math.pow(0.5 + 0.5 * Math.sin(time * 1.7 - i * 0.62), 3);
        const band = [music.bass, music.mid, music.high][i % 3];
        const near = (centres[i] + box.left - pointerX) / (box.width * 0.09);
        const goal =
          1 +
          (wave * (music.playing ? 0.35 : 0.8) +
            band * (0.5 + 0.5 * Math.sin(i * 2.4 + time * 0.5)) * 1.3 +
            Math.exp(-near * near) * inside * 1.7) *
            (tall ? 0.24 : 1);
        heights[i] += (goal - heights[i]) * ease;
        letter.style.transform = `scaleY(${heights[i].toFixed(3)})`;
      });
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(element);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    sight.observe(element);
    window.addEventListener("pointermove", move, { passive: true });
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      size.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <h2 ref={root} id={id} className="skyline">
      <span className="visually-hidden">{lines.join(" ")}</span>
      {lines.map((line) => (
        <span key={line} aria-hidden="true">
          {line.split(" ").map((word) => (
            <span key={word}>
              {[...word].map((letter, i) => (
                <i key={i}>{letter}</i>
              ))}
            </span>
          ))}
        </span>
      ))}
    </h2>
  );
}
