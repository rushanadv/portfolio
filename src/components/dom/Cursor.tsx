"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

export function Cursor() {
  const cursor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = cursor.current;
    if (!node) return;
    const enabled = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let lastX = 0;
    let lastY = 0;
    let movedAt = 0;
    let stretch = 0;
    let angle = 0;
    let visible = false;
    const move = (event: PointerEvent) => {
      if (!enabled.matches || event.pointerType !== "mouse") return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const target = event.target;
      const interactive =
        target instanceof Element &&
        !!target.closest(
          "a, button, input, textarea, select, summary, [role=button]",
        );
      stretch =
        visible && !interactive ? Math.min(1.6, Math.hypot(dx, dy) / 31) : 0;
      if (stretch > 0.05) angle = Math.atan2(dy, dx);
      visible = true;
      lastX = event.clientX;
      lastY = event.clientY;
      movedAt = performance.now();
      node.dataset.mode = interactive ? "target" : "block";
      node.dataset.visible = "true";
      node.style.left = `${lastX}px`;
      node.style.top = `${lastY}px`;
    };
    const hide = () => {
      visible = false;
      node.dataset.visible = "false";
    };
    const render = () => {
      if (!visible) return;
      stretch *= 0.79;
      node.style.setProperty("--cursor-stretch", String(1 + stretch));
      node.style.setProperty("--cursor-angle", `${angle}rad`);
      node.dataset.idle = String(performance.now() - movedAt > 390);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    enabled.addEventListener("change", hide);
    gsap.ticker.add(render);
    return () => {
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
      enabled.removeEventListener("change", hide);
      gsap.ticker.remove(render);
    };
  }, []);

  return (
    <span ref={cursor} className="signal-cursor" aria-hidden="true">
      <span>█</span>
      <span>[ ]</span>
    </span>
  );
}
