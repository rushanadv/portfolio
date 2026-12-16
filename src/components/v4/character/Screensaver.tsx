"use client";

import { useEffect, useState } from "react";
import { dots } from "@/lib/dots/api";
import { textInput } from "./TypeAnywhere";

const idleDelay = 45_000;
const inputs = [
  "pointermove",
  "pointerdown",
  "keydown",
  "wheel",
  "touchstart",
  "scroll",
  "focusin",
];

export function Screensaver() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let idle = false;
    let activityAt = performance.now();

    function wake() {
      activityAt = performance.now();
      if (idle) {
        idle = false;
        dots.resume("field");
        document.documentElement.removeAttribute("data-v4-idle");
        setActive(false);
      }
      if (document.hidden || calm.matches) {
        window.clearTimeout(timer);
        timer = 0;
      } else arm();
    }

    function arm() {
      if (timer || document.hidden || calm.matches) return;
      timer = window.setTimeout(
        check,
        Math.max(0, idleDelay - (performance.now() - activityAt)),
      );
    }

    function check() {
      timer = 0;
      if (document.hidden || calm.matches) return;
      if (performance.now() - activityAt < idleDelay) {
        arm();
        return;
      }
      if (
        !document.documentElement.hasAttribute("data-v4-gl") ||
        document.activeElement?.matches(textInput) ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      ) {
        activityAt = performance.now();
        arm();
        return;
      }
      idle = true;
      document.documentElement.setAttribute("data-v4-idle", "");
      setActive(true);
      void dots.morphTo("field", { duration: 1900 }).catch(wake);
    }

    for (const name of inputs)
      window.addEventListener(name, wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
    calm.addEventListener("change", wake);
    arm();

    return () => {
      window.clearTimeout(timer);
      for (const name of inputs) window.removeEventListener(name, wake);
      document.removeEventListener("visibilitychange", wake);
      calm.removeEventListener("change", wake);
      if (idle) {
        document.documentElement.removeAttribute("data-v4-idle");
        dots.resume("field");
      }
    };
  }, []);

  return active ? (
    <p className="v4-label v4-screensaver-note" aria-hidden="true">
      Signal idle · move or press a key
    </p>
  ) : null;
}
