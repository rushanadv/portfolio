"use client";

import {
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";

const keyOffsets: Partial<Record<string, number>> = {
  ArrowLeft: -7,
  ArrowRight: 7,
  ArrowUp: -1,
  ArrowDown: 1,
  Home: -Infinity,
  End: Infinity,
};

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

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const offset = keyOffsets[event.key];
    const current = event.target;
    if (typeof offset !== "number" || !(current instanceof SVGElement)) return;
    const cells = [
      ...event.currentTarget.querySelectorAll<SVGElement>("[data-tip]"),
    ];
    const index = cells.indexOf(current);
    if (index < 0) return;
    event.preventDefault();
    const next = cells[Math.min(cells.length - 1, Math.max(0, index + offset))];
    if (next !== current) next.focus();
  }

  function focusDay(event: FocusEvent<HTMLDivElement>) {
    const current = event.target;
    const previous = event.currentTarget.querySelector<SVGElement>(
      "[data-tip][tabindex='0']",
    );
    if (current instanceof SVGElement && current.hasAttribute("data-tip")) {
      if (previous) previous.tabIndex = -1;
      current.tabIndex = 0;
    }
    showFrom(current);
  }

  return (
    <div
      ref={wrap}
      className="v4-gh-grid-wrap"
      onKeyDown={navigate}
      onPointerOver={(e) => showFrom(e.target)}
      onPointerOut={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setTip(null);
      }}
      onFocus={focusDay}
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
