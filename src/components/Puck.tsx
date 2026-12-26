"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";
import { scenes } from "@/content/scenes";
import { stage } from "@/lib/stage";

/** A ring that travels with the mouse where something can be held open. It fills while it is held. */
export function Puck() {
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const element = ring.current!;
    const goal = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    let free = false;
    let on = false;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      goal.x = event.clientX;
      goal.y = event.clientY;
      free = !(event.target as Element).closest?.(
        "a, button, input, textarea, video, dialog, header, footer",
      );
    };
    const leave = () => (free = false);
    const tick = (_: number, deltaMs: number) => {
      const next =
        free &&
        !!scenes[stage.from].screen &&
        stage.mix < 0.05 &&
        stage.fade > 0.6 &&
        !stage.station &&
        document.documentElement.classList.contains("field-on");
      if (next !== on) {
        on = next;
        element.toggleAttribute("data-on", on);
        // It starts where the mouse is, not where it was last seen.
        if (on) Object.assign(at, goal);
      }
      if (!on) return;
      const pull = 1 - Math.exp(-Math.min(deltaMs, 60) * 0.014);
      at.x += (goal.x - at.x) * pull;
      at.y += (goal.y - at.y) * pull;
      element.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`;
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    gsap.ticker.add(tick);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      gsap.ticker.remove(tick);
    };
  }, []);
  return (
    <div ref={ring} className="puck" aria-hidden="true">
      <svg viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="37" />
        <circle cx="40" cy="40" r="37" pathLength="1" />
      </svg>
      <span>Hold</span>
    </div>
  );
}
