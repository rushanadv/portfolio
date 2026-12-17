"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { site } from "@/content/site";
import { setSoundEnabled, storedSound } from "@/lib/v4/sound";
import { useV4, v4Signal } from "@/lib/v4/store";

const minimumMs = 1500;
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/** Counts real loading (fonts, portrait, WebGL first frame), then asks about sound. */
export function Preloader({ home }: { home: boolean }) {
  const intro = useV4((state) => state.intro);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  const enteredOnce = useRef(false);
  const dialog = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const second = useRef<HTMLButtonElement>(null);

  const enter = useCallback(
    (sound: boolean) => {
      if (enteredOnce.current) return;
      enteredOnce.current = true;
      try {
        window.sessionStorage.setItem("v4-entered", "1");
      } catch {
        // Ignore storage quota / privacy mode errors.
      }
      v4Signal.introPortrait =
        home && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      setSoundEnabled(sound);
      useV4.getState().setSound(sound);
      // Start the first rendered portrait frame under the shutter.
      useV4.getState().setIntro("live");
      setLeaving(true);
      dialog.current?.focus({ preventScroll: true });
    },
    [home],
  );

  useIsomorphicLayoutEffect(() => {
    const store = useV4.getState();
    let entered = store.intro === "live";
    if (!entered) {
      try {
        entered = window.sessionStorage.getItem("v4-entered") === "1";
      } catch {
        entered = false;
      }
    }
    if (!entered) return;
    setGone(true);
    if (store.intro !== "live") {
      if (storedSound()) {
        setSoundEnabled(true);
        store.setSound(true);
      }
      store.setIntro("live");
    }
  }, []);

  // Built-in tasks: fonts and the portrait image.
  useEffect(() => {
    const store = useV4.getState();
    store.addTask("fonts");
    store.addTask("portrait");
    void document.fonts.ready.then(() => useV4.getState().finishTask("fonts"));
    const image = new Image();
    image.src = site.avatar.image;
    image
      .decode()
      .catch(() => undefined)
      .finally(() => useV4.getState().finishTask("portrait"));
  }, []);

  useEffect(() => {
    if (intro !== "loading") return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    const failSafe = start + 7000;
    let shown = 0;
    let frame = 0;
    const loop = (now: number) => {
      const tasks = Object.values(useV4.getState().tasks);
      const real =
        now > failSafe || !tasks.length
          ? 1
          : tasks.filter(Boolean).length / tasks.length;
      const time = calm ? 1 : Math.min(1, (now - start) / minimumMs);
      const target = Math.min(real, time);
      shown += (target - shown) * (calm ? 1 : 0.09);
      if (target - shown < 0.002) shown = target;
      const value = Math.round(shown * 100);
      if (count.current)
        count.current.textContent = String(value).padStart(3, "0");
      if (bar.current) bar.current.style.transform = `scaleX(${shown})`;
      if (shown >= 1) {
        const remembered = storedSound();
        if (remembered === null) useV4.getState().setIntro("choice");
        else enter(remembered);
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [enter, intro]);

  useEffect(() => {
    if (intro === "choice") first.current?.focus({ preventScroll: true });
  }, [intro]);

  // Keep keyboard focus trapped inside the preloader dialog while visible.
  useEffect(() => {
    if (gone || (intro === "live" && !leaving)) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      event.preventDefault();
      if (intro !== "choice") return;
      const active = document.activeElement;
      const next =
        active === first.current && !event.shiftKey
          ? second.current
          : active === second.current && event.shiftKey
            ? first.current
            : active === second.current && !event.shiftKey
              ? first.current
              : active === first.current && event.shiftKey
                ? second.current
                : first.current;
      next?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [gone, intro, leaving]);

  const finish = useCallback(() => {
    v4Signal.introPortrait = false;
    setGone(true);
    document
      .querySelector<HTMLElement>("#main")
      ?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!leaving || gone) return;
    const timeout = window.setTimeout(finish, 1150);
    return () => window.clearTimeout(timeout);
  }, [finish, gone, leaving]);

  if (gone) return null;
  const firstName = site.name.split(" ")[0];
  const lastName = site.name.split(" ").slice(1).join(" ");

  return (
    <div
      ref={dialog}
      className="v4-preloader"
      data-home={home || undefined}
      tabIndex={-1}
      onTransitionEnd={(event) => {
        if (
          leaving &&
          event.target === event.currentTarget &&
          (event.propertyName === "clip-path" ||
            event.propertyName === "opacity")
        )
          finish();
      }}
      data-state={leaving ? "leaving" : intro}
      role="dialog"
      aria-modal="true"
      aria-label="Loading"
    >
      <div className="v4-preloader-name" aria-hidden="true">
        <span className="v4-line">
          <span>{firstName}</span>
        </span>
        <span className="v4-line">
          <span>
            <em>{lastName}</em>
          </span>
        </span>
      </div>
      <p className="v4-preloader-meta v4-label">
        Portfolio — {new Date().getFullYear()}
      </p>
      <div className="v4-preloader-choice">
        <p className="v4-label">Best with sound</p>
        <div>
          <button
            ref={first}
            type="button"
            className="v4-pill v4-pill--solid"
            onClick={() => enter(true)}
            disabled={intro !== "choice" || leaving}
          >
            Enter with sound
          </button>
          <button
            ref={second}
            type="button"
            className="v4-pill"
            onClick={() => enter(false)}
            disabled={intro !== "choice" || leaving}
          >
            Enter quietly
          </button>
        </div>
      </div>
      <span className="v4-preloader-count" aria-hidden="true">
        <span ref={count}>000</span>
      </span>
      <span className="v4-preloader-bar" aria-hidden="true">
        <span ref={bar} />
      </span>
    </div>
  );
}
