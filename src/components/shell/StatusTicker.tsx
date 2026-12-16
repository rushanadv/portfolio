"use client";

import { useEffect, useRef } from "react";
import { signalIdle, subscribeSignalIdle } from "@/lib/signalIdle";
import { useSiteStore, type Section } from "@/store/useSiteStore";

// One line of character per section, typed into the bottom bar.
const lines: Record<Section, string[]> = {
  hero: [
    "signal acquired",
    "say hi to the face, it's watching",
    "go on, type something",
  ],
  about: ["reading the dossier", "cursor over the dark, there are secrets"],
  work: ["4 channels broadcasting", "hover the monitor"],
  "signal-log": ["a year of commits, rendered in text"],
  stack: ["still compiling", "learning in public"],
  experience: ["awaiting first commit"],
  contact: ["uplink open", "scatter the letters", "type help in the terminal"],
} as Record<Section, string[]>;

export function StatusTicker() {
  const section = useSiteStore((state) => state.activeSection);
  const node = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = node.current;
    if (!el) return;
    const options = [...(lines[section] ?? [])];
    // A little personality from the visitor's own clock, on the first section only.
    if (section === "hero") {
      const hour = new Date().getHours();
      options.push(
        hour < 5
          ? "you're up late. respect."
          : hour < 12
            ? "good morning, early bird"
            : hour < 18
              ? "afternoon. good time to look around"
              : "evening. best hour for side projects",
      );
    }
    options.push("press ⌘K for anything");
    if (!options.length) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index = 0;
    let typing = 0;
    const type = (text: string) => {
      window.clearInterval(typing);
      if (calm) {
        el.textContent = text;
        return;
      }
      let n = 0;
      typing = window.setInterval(() => {
        n += 1;
        el.textContent = text.slice(0, n);
        if (n >= text.length) window.clearInterval(typing);
      }, 26);
    };
    const announceIdle = (active: boolean) => {
      if (active) {
        window.clearInterval(typing);
        el.textContent = "signal idle // still here?";
      } else {
        el.textContent = options[index];
      }
    };
    const unsubscribe = subscribeSignalIdle(announceIdle);
    if (signalIdle.active) announceIdle(true);
    else type(options[0]);
    const rotate = window.setInterval(() => {
      if (signalIdle.active) return;
      index = (index + 1) % options.length;
      type(options[index]);
    }, 5200);
    return () => {
      window.clearInterval(typing);
      window.clearInterval(rotate);
      unsubscribe();
    };
  }, [section]);

  return (
    <span className="status-ticker" aria-hidden="true">
      <b>›</b> <span ref={node} />
      <i className="status-caret">▍</i>
    </span>
  );
}
