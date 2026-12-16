"use client";

import { useEffect, useRef, useState } from "react";
import { dots } from "@/lib/dots/api";

const reactions = [
  "The particles scatter.",
  "STOP",
  "PLEASE",
  "That was the big one.",
] as const;

export function DoNotPress() {
  const [message, setMessage] = useState("");
  const presses = useRef(0);
  const timeout = useRef(0);

  useEffect(() => {
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !timeout.current) return;
      window.clearTimeout(timeout.current);
      timeout.current = 0;
      dots.resume();
      setMessage("");
    };
    window.addEventListener("keydown", dismiss);
    return () => {
      window.removeEventListener("keydown", dismiss);
      window.clearTimeout(timeout.current);
    };
  }, []);

  function react() {
    const step = presses.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    presses.current = (step + 1) % reactions.length;
    setMessage(reactions[step]);
    if (step === 1 || step === 2) {
      void dots
        .showText(reactions[step], { duration: 700, holdMs: 2400 })
        .catch(() => {});
    } else if (step === 3) {
      window.dispatchEvent(new Event("signal:chaos-climax"));
      if (!calm) {
        dots.burst(undefined, undefined, 28);
      }
      dots.resume();
    } else {
      dots.burst();
    }

    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => {
      setMessage("");
      timeout.current = 0;
    }, 3400);
  }

  return (
    <div className="v4-chaos">
      <button type="button" onClick={react}>
        Do not press
      </button>
      <span role="status">{message}</span>
    </div>
  );
}
