"use client";

import { useEffect, useRef, useState } from "react";
import { stage } from "@/lib/stage";

/** Press and hold anywhere to see the real thing. This does the same for a key or a tap. */
export function LookInside({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const look = (next: boolean) => {
    stage.peek = next;
    setOpen(next);
  };
  useEffect(() => {
    if (!open) return;
    // It also closes when the visitor moves on.
    const close = () => look(false);
    const key = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("wheel", close, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", close);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <button
      ref={button}
      type="button"
      className="inside"
      aria-pressed={open}
      aria-label={`Look inside ${title}`}
      onClick={() => look(!open)}
      onBlur={() => open && look(false)}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" />
        <circle cx="24" cy="24" r="21" pathLength="1" />
      </svg>
      <span>{open ? "Close" : "Hold to look inside"}</span>
    </button>
  );
}
