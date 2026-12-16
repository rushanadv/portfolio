"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { onScrollFrame } from "@/lib/lenis";

/** Full-bleed cover that settles from a slight zoom as it scrolls past. */
export function CaseCover({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return onScrollFrame(() => {
      const box = frame.current?.getBoundingClientRect();
      if (!box || !inner.current || box.bottom < 0 || box.top > innerHeight)
        return;
      const p = Math.min(
        1,
        Math.max(0, (innerHeight - box.top) / (innerHeight + box.height)),
      );
      inner.current.style.transform = `scale(${(1.16 - 0.16 * p).toFixed(4)})`;
    });
  }, []);
  return (
    <div className="v4-case-cover" ref={frame} data-reveal>
      <div className="v4-case-cover-inner" ref={inner}>
        {children}
      </div>
    </div>
  );
}
