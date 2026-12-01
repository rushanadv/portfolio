"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { unlockCrtAudio } from "@/lib/audio";
import { useBootPreload, useBootProgress } from "@/lib/bootPreload";
import { useSiteStore } from "@/store/useSiteStore";
import { BootSequence } from "./BootSequence";

const visitKey = "signal-visited";

export function Gate({ githubStatus }: { githubStatus: string }) {
  const phase = useSiteStore((state) => state.introState);
  const progress = useBootProgress();
  const [mode, setMode] = useState<"full" | "condensed" | null>(null);
  useBootPreload(mode !== null);
  const [typed, setTyped] = useState(false);
  const [queued, setQueued] = useState(false);
  const overlay = useRef<HTMLDivElement>(null);
  const ready = typed && progress.settled === progress.total;

  const finish = useCallback(() => {
    if (useSiteStore.getState().introState === "live") return;
    useSiteStore.getState().setIntro("live");
    try {
      localStorage.setItem(visitKey, "1");
    } catch {
      // Storage is optional.
    }
    if (overlay.current?.contains(document.activeElement)) {
      document.getElementById("hero")?.focus({ preventScroll: true });
    }
  }, []);

  const enter = useCallback(() => {
    const state = useSiteStore.getState();
    if (state.introState !== "boot" || queued) return;
    state.setSound(true);
    unlockCrtAudio();
    setQueued(true);
    if (ready) state.setIntro("gate");
  }, [queued, ready]);

  useLayoutEffect(() => {
    if (useSiteStore.getState().introState === "live") return;
    if (location.hash) {
      finish();
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      useSiteStore.getState().setIntro("live");
      return;
    }

    let returning = false;
    try {
      returning = localStorage.getItem(visitKey) === "1";
    } catch {
      // The full sequence remains available.
    }
    setMode(returning ? "condensed" : "full");
    if (document.activeElement === document.body) {
      overlay.current?.focus({ preventScroll: true });
    }
  }, [finish]);

  useEffect(() => {
    if (!queued || !ready || phase !== "boot") return;
    const timer = window.setTimeout(
      () => useSiteStore.getState().setIntro("gate"),
      180,
    );
    return () => window.clearTimeout(timer);
  }, [phase, queued, ready]);

  useEffect(() => {
    if (phase === "live") return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const skipForMotion = () => {
      if (motion.matches) finish();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        finish();
      }
      if (
        event.key === "Enter" &&
        !(
          event.target instanceof Element &&
          event.target.closest("button, a[href]")
        )
      ) {
        event.preventDefault();
        if (!event.repeat) enter();
      }
      if (event.key === "Tab") {
        const buttons = Array.from(
          overlay.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled), a[href]",
          ) ?? [],
        );
        const first = buttons[0];
        const last = buttons.at(-1);
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === overlay.current)
        ) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (
        event.target instanceof Node &&
        !overlay.current?.contains(event.target)
      )
        finish();
    };
    document.addEventListener("focusin", onFocus);
    window.addEventListener("keydown", onKey);
    motion.addEventListener("change", skipForMotion);
    return () => {
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("keydown", onKey);
      motion.removeEventListener("change", skipForMotion);
    };
  }, [enter, finish, phase]);

  if (phase === "live") return null;

  return (
    <div
      className="boot"
      data-state={phase}
      data-mode={mode ?? undefined}
      role="dialog"
      aria-modal="true"
      aria-label="SIGNAL startup"
      ref={overlay}
      tabIndex={-1}
    >
      <div className="boot-screen" aria-hidden="true" />
      <div className="boot-beam" aria-hidden="true" />
      {mode && (
        <BootSequence
          mode={mode}
          githubStatus={githubStatus}
          progress={progress}
          melting={phase === "gate"}
          ready={ready}
          onTyped={setTyped}
          onEnter={enter}
          onComplete={finish}
        />
      )}
      <a
        href="#hero"
        className="skip-intro"
        aria-label="Skip intro"
        onClick={(event) => {
          event.preventDefault();
          finish();
        }}
      >
        skip <span aria-hidden="true">›</span>
      </a>
    </div>
  );
}
