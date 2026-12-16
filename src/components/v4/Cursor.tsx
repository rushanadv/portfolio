"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** A small dot that grows into a labelled disc over interactive things, hides over inputs. */
export function Cursor() {
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    delete element.dataset.mode;
    delete element.dataset.down;
    delete element.dataset.input;
    if (label.current) label.current.textContent = "";
  }, [pathname]);

  useEffect(() => {
    const element = root.current;
    if (!element || !matchMedia("(pointer: fine)").matches) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = { x: -100, y: -100 };
    const current = { x: -100, y: -100 };
    let frame = 0;

    const updateHit = (node: Element | null) => {
      if (
        node?.closest?.('input, textarea, select, [contenteditable="true"]')
      ) {
        element.dataset.input = "";
        delete element.dataset.mode;
        if (label.current) label.current.textContent = "";
        return;
      }
      delete element.dataset.input;
      const hit = node?.closest?.("[data-cursor], a, button:not(:disabled)");
      const text = hit?.getAttribute("data-cursor") ?? "";
      if (hit) element.dataset.mode = text ? "label" : "hover";
      else delete element.dataset.mode;
      if (label.current && label.current.textContent !== text)
        label.current.textContent = text;
    };

    const onMove = (event: PointerEvent) => {
      target.x = event.clientX;
      target.y = event.clientY;
      element.dataset.visible = "";
      updateHit(event.target as Element | null);
    };
    const onScroll = () => {
      if (!("visible" in element.dataset)) return;
      updateHit(document.elementFromPoint(target.x, target.y));
    };
    const onLeave = () => {
      delete element.dataset.visible;
      delete element.dataset.mode;
      delete element.dataset.down;
      delete element.dataset.input;
    };
    const onDown = () => (element.dataset.down = "");
    const onUp = () => {
      delete element.dataset.down;
      if ("visible" in element.dataset) {
        requestAnimationFrame(() =>
          updateHit(document.elementFromPoint(target.x, target.y)),
        );
      }
    };
    const loop = () => {
      const k = calm ? 1 : 0.3;
      current.x += (target.x - current.x) * k;
      current.y += (target.y - current.y) * k;
      element.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
      frame = requestAnimationFrame(loop);
    };
    document.documentElement.setAttribute("data-v4-cursor", "");
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      document.documentElement.removeAttribute("data-v4-cursor");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div className="v4-cursor" ref={root} aria-hidden="true">
      <span className="v4-cursor-disc">
        <span ref={label} />
      </span>
    </div>
  );
}
