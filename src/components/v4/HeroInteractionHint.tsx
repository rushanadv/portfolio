"use client";

import { useEffect, useRef } from "react";

const hintKey = "signal:v3-portrait-interacted";

export function HeroInteractionHint() {
  const hint = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = hint.current;
    const portrait = node?.previousElementSibling;
    const finePointer = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    if (!node || !portrait || !finePointer.matches) return;
    try {
      if (localStorage.getItem(hintKey)) return;
    } catch {}

    node.dataset.show = "";
    function dismiss() {
      if (!node) return;
      delete node.dataset.show;
      try {
        localStorage.setItem(hintKey, "1");
      } catch {}
      unlisten();
    }
    function unlisten() {
      portrait?.removeEventListener("pointermove", dismiss);
      portrait?.removeEventListener("pointerdown", dismiss);
    }
    portrait.addEventListener("pointermove", dismiss);
    portrait.addEventListener("pointerdown", dismiss);
    return unlisten;
  }, []);

  return (
    <span ref={hint} className="v4-label v4-portrait-hint">
      move · click · hold
    </span>
  );
}
