"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

const glyphs = "#%/01<>+=";

/**
 * Two global pointer behaviours:
 * - a small label that trails the cursor over anything marked `data-cursor="label"`
 * - `data-magnet` elements lean toward the cursor and spring back
 */
export function CursorTag() {
  const tag = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = tag.current;
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (!node || !fine.matches) return;

    const pos = { x: -200, y: -200, tx: -200, ty: -200 };
    let label = "";
    let scramble = 0;
    let magnet: HTMLElement | null = null;

    const setLabel = (next: string) => {
      if (next === label) return;
      label = next;
      window.clearInterval(scramble);
      node.dataset.on = next ? "true" : "false";
      if (!next) return;
      if (calm.matches) {
        node.textContent = next;
        return;
      }
      let step = 0;
      scramble = window.setInterval(() => {
        step += 1;
        node.textContent = Array.from(next, (char, i) =>
          i < step / 2 ? char : glyphs[(i * 7 + step) % glyphs.length],
        ).join("");
        if (step / 2 >= next.length) window.clearInterval(scramble);
      }, 28);
    };

    const release = (element: HTMLElement) =>
      gsap.to(element, {
        x: 0,
        y: 0,
        duration: 0.6,
        ease: "elastic.out(1, 0.4)",
        overwrite: "auto",
      });

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pos.tx = event.clientX;
      pos.ty = event.clientY;
      const target = event.target instanceof Element ? event.target : null;
      const labelled = target?.closest<HTMLElement>("[data-cursor]");
      setLabel(labelled?.dataset.cursor ?? "");

      const pull = target?.closest<HTMLElement>("[data-magnet]") ?? null;
      if (magnet && magnet !== pull) release(magnet);
      magnet = pull;
      if (pull && !calm.matches) {
        const rect = pull.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        gsap.to(pull, {
          x: dx * 0.28,
          y: dy * 0.4,
          duration: 0.35,
          ease: "power3.out",
          overwrite: "auto",
        });
      }
    };
    const leave = () => {
      setLabel("");
      if (magnet) release(magnet);
      magnet = null;
    };

    const tick = () => {
      pos.x += (pos.tx - pos.x) * 0.2;
      pos.y += (pos.ty - pos.y) * 0.2;
      node.style.transform = `translate(${pos.x + 18}px, ${pos.y + 18}px)`;
    };
    gsap.ticker.add(tick);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.clearInterval(scramble);
      gsap.ticker.remove(tick);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <span className="cursor-tag" ref={tag} aria-hidden="true" />;
}
