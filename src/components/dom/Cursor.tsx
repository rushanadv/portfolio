"use client";

import { useEffect, useRef } from "react";
import { portraitTransition } from "@/lib/portraitTransition";
import { fxConfig } from "@/lib/fxConfig";
import { useSiteStore } from "@/store/useSiteStore";
import { DecryptLens } from "./DecryptLens";
import { gsap } from "@/lib/gsap";

export function Cursor() {
  const trail = useRef<HTMLSpanElement>(null);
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
    let targetBox: DOMRect | null = null;
    let head = 0;
    let emitted = 0;
    const dots = [...(trail.current?.children ?? [])] as HTMLElement[];
    const move = (event: PointerEvent) => {
      if (!enabled.matches || event.pointerType !== "mouse") return;
      const state = useSiteStore.getState();
      if (
        fxConfig.decryptLens &&
        state.introState === "live" &&
        !state.noFlash &&
        !document.documentElement.hasAttribute("data-destruct-eye")
      ) {
        if (visible) hide();
        return;
      }
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const target = event.target;
      const control =
        target instanceof Element
          ? target.closest(
              "a, button, input, textarea, select, summary, [role=button]",
            )
          : null;
      const interactive = Boolean(control);
      targetBox = portraitTransition.enabled
        ? (control?.getBoundingClientRect() ?? null)
        : null;
      stretch =
        visible && !interactive ? Math.min(1.6, Math.hypot(dx, dy) / 31) : 0;
      if (stretch > 0.05) angle = Math.atan2(dy, dx);
      visible = true;
      lastX = event.clientX;
      lastY = event.clientY;
      movedAt = performance.now();
      node.dataset.mode = interactive ? "target" : "block";
      node.dataset.visible = "true";
      node.toggleAttribute("data-magnetic", Boolean(targetBox));
      node.style.left = `${targetBox ? targetBox.left + targetBox.width / 2 : lastX}px`;
      node.style.top = `${targetBox ? targetBox.top + targetBox.height / 2 : lastY}px`;
      if (targetBox)
        node.style.setProperty("--target-width", `${targetBox.width + 12}px`);
      if (
        !interactive &&
        portraitTransition.enabled &&
        movedAt - emitted > 28
      ) {
        const dot = dots[head++ % dots.length];
        dot.style.left = `${lastX}px`;
        dot.style.top = `${lastY}px`;
        gsap.fromTo(
          dot,
          { opacity: 0.67, scale: 1 },
          {
            opacity: 0,
            scale: 0.45,
            duration: 0.23,
            ease: "power2.out",
            overwrite: true,
          },
        );
        emitted = movedAt;
      }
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
      gsap.killTweensOf(dots);
    };
  }, []);

  return (
    <>
      <DecryptLens />
      <span className="cursor-trail" aria-hidden="true" ref={trail}>
        {["·", "░", "+", "/", "▒", "×"].map((glyph) => (
          <i key={glyph}>{glyph}</i>
        ))}
      </span>
      <span ref={cursor} className="signal-cursor" aria-hidden="true">
        <span>█</span>
        <span>[ ]</span>
      </span>
    </>
  );
}
