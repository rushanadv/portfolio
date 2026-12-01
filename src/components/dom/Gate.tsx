"use client";

import { useEffect } from "react";
import { useSiteStore } from "@/store/useSiteStore";

export function Gate() {
  const phase = useSiteStore((state) => state.introState);
  const setIntro = useSiteStore((state) => state.setIntro);

  useEffect(() => {
    if (phase === "live") return;
    const finish = () => {
      setIntro("live");
      try {
        localStorage.setItem("signal-visited", "1");
      } catch {}
    };
    if (
      location.hash ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      finish();
      return;
    }
    let returning = false;
    try {
      returning = localStorage.getItem("signal-visited") === "1";
    } catch {}
    const timer = window.setTimeout(finish, returning ? 2000 : 2800);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [phase, setIntro]);

  if (phase === "live") return null;
  return (
    <div className="boot" role="dialog" aria-label="SIGNAL startup">
      <p className="boot-title">SIGNAL.</p>
      <p>Signal acquired</p>
      <a
        className="skip-intro"
        href="#hero"
        onClick={(event) => {
          event.preventDefault();
          setIntro("live");
          try {
            localStorage.setItem("signal-visited", "1");
          } catch {}
        }}
      >
        Skip intro ↗
      </a>
    </div>
  );
}
