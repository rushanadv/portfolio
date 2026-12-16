"use client";

import { useRef, useState, type ReactNode } from "react";

export function GitHubTooltip({ children }: { children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{
    text: string;
    x: number;
    y: number;
    align: "left" | "center" | "right";
  } | null>(null);

  function showFrom(target: EventTarget | null) {
    const el = (target as Element | null)?.closest?.("[data-tip]");
    const text = el?.getAttribute("data-tip");
    const box = wrap.current?.getBoundingClientRect();
    const cell = el?.getBoundingClientRect();
    if (!text || !box || !cell) return setTip(null);
    const x = cell.left - box.left + cell.width / 2;
    const align = x < 96 ? "left" : x > box.width - 96 ? "right" : "center";
    setTip({
      text,
      x,
      y: cell.top - box.top,
      align,
    });
  }

  return (
    <div
      ref={wrap}
      className="v4-gh-grid-wrap"
      onPointerOver={(e) => showFrom(e.target)}
      onPointerOut={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setTip(null);
      }}
      onFocus={(e) => showFrom(e.target)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setTip(null);
      }}
    >
      {children}
      {tip && (
        <div
          className="v4-gh-tip"
          data-align={tip.align}
          role="status"
          style={{ left: `${tip.x}px`, top: `${tip.y}px` }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}
