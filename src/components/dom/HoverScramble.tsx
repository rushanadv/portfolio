"use client";

import { useEffect } from "react";

const glyphs = "#%/01<>+=*";
const selector = ".hud nav a, .hud nav button, .section-label, [data-scramble]";

/** Nav links and labels scramble briefly when hovered. Text-only elements only. */
export function HoverScramble() {
  useEffect(() => {
    if (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !matchMedia("(hover: hover)").matches
    )
      return;
    const running = new WeakSet<Element>();
    const enter = (event: PointerEvent) => {
      const target =
        event.target instanceof Element ? event.target.closest(selector) : null;
      if (!target || running.has(target)) return;
      // Only touch elements that hold a single text node, so React stays in charge.
      if (
        target.childNodes.length !== 1 ||
        target.firstChild?.nodeType !== Node.TEXT_NODE
      )
        return;
      const text = target.firstChild as Text;
      const final = text.data;
      running.add(target);
      let step = 0;
      const timer = window.setInterval(() => {
        step += 1;
        text.data = Array.from(final, (char, i) =>
          char === " " || i < step / 1.5
            ? char
            : glyphs[(i * 3 + step) % glyphs.length],
        ).join("");
        if (step / 1.5 >= final.length) {
          window.clearInterval(timer);
          text.data = final;
          running.delete(target);
        }
      }, 24);
    };
    document.addEventListener("pointerover", enter);
    return () => document.removeEventListener("pointerover", enter);
  }, []);
  return null;
}
