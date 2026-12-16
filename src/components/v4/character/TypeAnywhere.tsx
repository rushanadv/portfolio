"use client";

import { useEffect } from "react";
import { dots } from "@/lib/dots/api";
import { v4Signal } from "@/lib/v4/store";

export const textInput =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';

export function TypeAnywhere() {
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let word = "";
    let lastKey = 0;
    let lastSubmission = -Infinity;

    const reset = () => {
      word = "";
    };
    const key = (event: KeyboardEvent) => {
      if (
        !document.documentElement.hasAttribute("data-v4-gl") ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.repeat ||
        calm.matches ||
        document.hidden ||
        document.querySelector('dialog[open], [aria-modal="true"]') ||
        (event.target instanceof Element && event.target.closest(textInput))
      ) {
        reset();
        return;
      }
      const now = performance.now();
      if (now - lastKey > 5000) reset();
      lastKey = now;

      if (event.key === "Escape") {
        reset();
        return;
      }
      if (event.key === "Backspace") {
        word = Array.from(word).slice(0, -1).join("");
      } else if (event.key === "Enter") {
        if (
          word &&
          now - lastSubmission > 350 &&
          !(
            event.target instanceof Element &&
            event.target.closest("a, button, summary, [role='button']")
          )
        ) {
          lastSubmission = now;
          void dots.showText(word, { duration: 740 }).catch(() => {});
        }
        reset();
      } else if (/^\p{L}$/u.test(event.key)) {
        word = Array.from(word + event.key)
          .slice(-20)
          .join("");
        const { x, y, active } = v4Signal.pointer;
        dots.emit(
          event.key,
          active ? ((x + 1) * innerWidth) / 2 : innerWidth / 2,
          active ? ((1 - y) * innerHeight) / 2 : innerHeight / 2,
        );
      }
    };

    window.addEventListener("keydown", key);
    document.addEventListener("focusin", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("focusin", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, []);

  return null;
}
