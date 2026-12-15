"use client";

import { recordTabReturnPress } from "@/lib/tabReturnPress";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { gsap } from "@/lib/gsap";
import {
  playSound,
  preloadDestructCues,
  startDestructHum,
  subscribeCaptions,
} from "@/lib/audio";
import { lockDestructScroll, scrollImmediately } from "@/lib/lenis";
import {
  createDestructTimeline,
  destructCues,
  destructSignal,
  destructWorld,
  resetDestruct,
} from "@/lib/selfDestruct";
import styles from "./do-not-press.module.css";

const ExplosionField = dynamic(() => import("../../canvas/ExplosionField"), {
  ssr: false,
});

class ParticleBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// Deterministic radial cracks from the centre of the screen.
const cracks = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 3) * 0.07;
  const reach = 38 + ((i * 17) % 26);
  let x = 50;
  let y = 50;
  let d = "M50 50";
  for (let step = 1; step <= 5; step += 1) {
    const jitter = (((i * 7 + step * 13) % 11) - 5) * 0.012;
    x += Math.cos(angle + jitter * step) * (reach / 5);
    y += Math.sin(angle + jitter * step) * (reach / 5);
    d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
});

function cinematicAllowed() {
  return Boolean(
    document.querySelector('.scene[data-gpu-tier="high"]') &&
    !document.documentElement.hasAttribute("data-no-flash") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
}

function collectDebris() {
  return Array.from(
    document.querySelectorAll(
      '.hud a, .hud button, .hud-bottom span, #work h3, #work [aria-label="Featured channels"] strong',
    ),
  )
    .slice(0, 24)
    .flatMap((node) => {
      const label = node.textContent?.trim() || node.getAttribute("aria-label");
      if (!label) return [];
      if (node.closest("a, button") === node) {
        const fragment = document.createElement("span");
        fragment.textContent = label;
        return [fragment];
      }
      const fragment = node.cloneNode(true) as HTMLElement;
      fragment.removeAttribute("id");
      fragment.removeAttribute("style");
      return [fragment];
    });
}

export function DoNotPress() {
  const [armed, setArmed] = useState(false);
  const [sequence, setSequence] = useState<{
    rich: boolean;
    debris: HTMLElement[];
  } | null>(null);
  const [ready, setReady] = useState(false);
  const [achievement, setAchievement] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const running = sequence !== null;
  const trigger = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const reboot = useRef<HTMLButtonElement>(null);
  const hum = useRef<(() => void) | undefined>(undefined);
  const clicks = useRef({ first: -Infinity, last: -Infinity });
  const rewinding = useRef(false);
  const nukeTimer = useRef(0);
  const rewindTween = useRef<gsap.core.Timeline | null>(null);

  function stopHum() {
    hum.current?.();
    hum.current = undefined;
    destructSignal.warning = false;
  }

  function activate() {
    if (!armed) {
      if (cinematicAllowed())
        void import("../../canvas/ExplosionField").catch(() => {});
      preloadDestructCues(destructCues);
      playSound("dnp-cover");
      setArmed(true);
      return;
    }
    stopHum();
    setArmed(false);
    recordTabReturnPress();
    try {
      const presses = Number(sessionStorage.getItem("signal-dnp") ?? "0") + 1;
      sessionStorage.setItem("signal-dnp", String(presses));
      if (presses >= 3) setAchievement(true);
    } catch {}
    const rich = cinematicAllowed();
    setSequence({ rich, debris: rich ? collectDebris() : [] });
  }

  function approaches() {
    destructSignal.warning = cinematicAllowed();
    hum.current ??= startDestructHum();
  }

  useEffect(() => () => stopHum(), []);

  useEffect(() => {
    if (!running) return;
    return subscribeCaptions((caption) => setSubtitle(caption?.text ?? ""));
  }, [running]);

  useEffect(() => {
    if (!sequence || !modal.current) return;
    const dialog = modal.current;
    const unlock = lockDestructScroll();
    dialog.showModal();
    dialog.focus();
    const scrollRestoration = history.scrollRestoration;
    let timeline: gsap.core.Timeline;
    const context = gsap.context(() => {
      timeline = createDestructTimeline(dialog, sequence.rich, () =>
        setReady(true),
      );
    }, dialog);
    const cancel = (event: Event) => {
      event.preventDefault();
      if (timeline.time() >= (sequence.rich ? 2.5 : 1.15)) return;
      setReady(false);
      setSequence(null);
      requestAnimationFrame(() =>
        trigger.current?.focus({ preventScroll: true }),
      );
    };
    dialog.addEventListener("cancel", cancel);
    return () => {
      dialog.removeEventListener("cancel", cancel);
      context.revert();
      rewindTween.current?.kill();
      resetDestruct();
      history.scrollRestoration = scrollRestoration;
      dialog.close();
      unlock();
    };
  }, [sequence]);

  useEffect(() => {
    if (ready) reboot.current?.focus({ preventScroll: true });
  }, [ready]);

  useEffect(() => {
    if (running && achievement) playSound("achievement-ding");
  }, [running, achievement]);

  function restart() {
    const dialog = modal.current;
    if (rewinding.current || !dialog || !sequence) return;
    rewinding.current = true;
    if (sequence.rich) destructSignal.rewind = 1;
    playSound("vhs-rewind");
    const rewind = gsap.timeline({
      onComplete: () => {
        try {
          localStorage.setItem("signal-visited", "1");
        } catch {}
        history.scrollRestoration = "manual";
        history.replaceState(
          history.state,
          "",
          location.pathname + location.search,
        );
        scrollImmediately(0);
        location.reload();
      },
    });
    rewindTween.current = rewind;
    if (sequence.rich) {
      dialog.dataset.rewinding = "true";
      destructSignal.age = -1;
      rewind
        .to(
          dialog.querySelector("[data-blackout]"),
          { opacity: 0.15, duration: 0.55 },
          0,
        )
        .to(
          Array.from(document.querySelectorAll(destructWorld)),
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.78,
            ease: "expo.inOut",
          },
          0,
        );
    }
    rewind.to(
      dialog,
      { opacity: 0, duration: 0.35, ease: "power4.inOut" },
      sequence.rich ? 0.62 : 0,
    );
  }

  function recordClick() {
    if (!ready || rewinding.current) return;
    const now = performance.now();
    if (now - clicks.current.last > 1500) clicks.current.first = now;
    clicks.current.last = now;
    if (now - clicks.current.first >= 5000) setAchievement(true);
  }

  return (
    <section className={styles.station} aria-labelledby="dnp-label">
      <h2 id="dnp-label">[ DO NOT PRESS ]</h2>
      <button
        ref={trigger}
        type="button"
        className={styles.switch}
        data-cursor="don't"
        data-armed={armed}
        aria-label={
          armed ? "Press the red button" : "Open the red button safety cover"
        }
        onClick={activate}
        onPointerDown={() => {
          if (!armed) return;
          window.clearTimeout(nukeTimer.current);
          nukeTimer.current = window.setTimeout(() => {
            destructSignal.nuke = true;
            trigger.current?.setAttribute("data-nuke", "true");
          }, 3000);
        }}
        onPointerUp={() => window.clearTimeout(nukeTimer.current)}
        onPointerEnter={approaches}
        onPointerLeave={stopHum}
        onFocus={approaches}
        onBlur={stopHum}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !armed) return;
          event.preventDefault();
          stopHum();
          setArmed(false);
        }}
      >
        <span className={styles.plate} aria-hidden="true">
          <span className={styles.dome} />
          <span className={styles.cover} />
        </span>
      </button>
      <p className={styles.note}>seriously.</p>
      {armed && (
        <button
          type="button"
          className={styles.cancel}
          onClick={() => {
            stopHum();
            setArmed(false);
            trigger.current?.focus();
          }}
        >
          cancel
        </button>
      )}
      {sequence &&
        createPortal(
          <dialog
            ref={modal}
            className={styles.overlay}
            aria-label="SIGNAL self-destruct sequence"
            tabIndex={-1}
            onClick={recordClick}
          >
            <div data-blackout className={styles.blackout} />
            <div className={styles.subtitle} role="status">
              {subtitle}
            </div>
            {sequence.rich && (
              <div className={styles.effects} aria-hidden="true">
                <div data-warning className={styles.warning} />
                <div data-ring className={styles.ring} />
                <div data-ring className={styles.ring} />
                <div data-ring className={styles.ring} />
                <svg
                  data-crack
                  className={styles.crack}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  {cracks.map((d, i) => (
                    <path key={i} d={d} pathLength={1} />
                  ))}
                </svg>
                <div data-fireball className={styles.fireball} />
                <div data-stem className={styles.stem} />
                <div data-hot-point className={styles.hotPoint} />
                <div data-smoke className={styles.smoke} />
                <div data-flash className={styles.flash} />
                <div className={styles.field}>
                  <ParticleBoundary>
                    <ExplosionField />
                  </ParticleBoundary>
                </div>
                {sequence.debris.map((fragment, index) => (
                  <span
                    data-debris
                    className={styles.debris}
                    key={index}
                    ref={(node) => {
                      node?.replaceChildren(fragment);
                    }}
                  />
                ))}
                {["3", "2", "1"].map((number) => (
                  <span key={number} data-count className={styles.count}>
                    {number}
                  </span>
                ))}
                <div className={styles.tracking} />
              </div>
            )}
            <div data-aftermath className={styles.aftermath}>
              <p aria-label="well. you pressed it. i told you not to.">
                {["well.", "you pressed it.", "i told you not to."].map(
                  (line) => (
                    <span
                      key={line}
                      className={styles.line}
                      aria-hidden="true"
                      data-pressed-line={
                        line === "you pressed it." ? "" : undefined
                      }
                    >
                      {Array.from(line, (letter, index) => (
                        <span data-letter key={index}>
                          {letter}
                        </span>
                      ))}
                    </span>
                  ),
                )}
              </p>
              {ready && (
                <button
                  type="button"
                  ref={reboot}
                  className={styles.reboot}
                  onClick={(event) => {
                    event.stopPropagation();
                    restart();
                  }}
                >
                  [ REBOOT ]
                </button>
              )}
              {achievement && (
                <div className={styles.achievement} role="status">
                  achievement unlocked: chaos agent
                </div>
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </section>
  );
}
