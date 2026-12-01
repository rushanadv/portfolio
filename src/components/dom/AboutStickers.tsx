"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";

export function AboutStickers({ commits }: { commits: number | null }) {
  const root = useRef<HTMLDivElement>(null);
  const chips = [
    `${site.hero.monthsBuilding ?? "?"} months building`,
    `${site.hero.projectCountFloor}+ projects`,
    commits === null ? "commits: loading" : `${commits} commits`,
  ];

  useEffect(() => {
    const node = root.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const items = Array.from(node.querySelectorAll<HTMLElement>(".sticker"));
    const pointer = { x: -999, y: -999 };
    const offsets = items.map(() => ({ x: 0, y: 0 }));
    const move = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    window.addEventListener("pointermove", move, { passive: true });
    let frame = 0;
    const tick = (time: number) => {
      items.forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - pointer.x;
        const dy = rect.top + rect.height / 2 - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 1 - distance / 220) * 70;
        const target = { x: (dx / distance) * push, y: (dy / distance) * push };
        const o = offsets[index];
        o.x += (target.x - o.x) * 0.1;
        o.y += (target.y - o.y) * 0.1;
        const bob = Math.sin(time / 1300 + index * 2.1) * 8;
        item.style.transform = `translate(${o.x}px, ${o.y + bob}px) rotate(${
          (index - 1) * 4 + o.x * 0.06
        }deg)`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <div className="about-stickers" aria-hidden="true" ref={root}>
      {chips.map((text, index) => (
        <span className="sticker" data-i={index} key={text}>
          {text}
        </span>
      ))}
    </div>
  );
}
