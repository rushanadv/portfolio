"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { playSound } from "@/lib/audio";
import styles from "./manifesto.module.css";

// The site's own thesis, flown through one word at a time.
const words = ["EVERYTHING", "HERE", "IS", "TEXT."];
const ramp = " .:-=+*#%@";
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * A sticky interlude: each word starts small and zooms through the camera as you
 * scroll. The last word melts into glyphs. Pure CSS sticky, so it never fights
 * the GSAP pins elsewhere on the page.
 */
export function Manifesto() {
  const root = useRef<HTMLDivElement>(null);
  const layers = useRef<Array<HTMLSpanElement | null>>([]);
  const counter = useRef<HTMLSpanElement>(null);
  const melt = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.dataset.motion = calm ? "calm" : "full";
    if (calm) return;

    let visible = false;
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    watcher.observe(node);

    let lastWord = -1;
    let previous = -1;
    const meltRows = 9;
    const meltCols = 64;

    const tick = () => {
      if (!visible) return;
      const rect = node.getBoundingClientRect();
      const travel = Math.max(1, rect.height - innerHeight);
      const progress = clamp(-rect.top / travel);
      if (Math.abs(progress - previous) < 0.0005) return;
      previous = progress;

      const span = 1 / words.length;
      layers.current.forEach((layer, i) => {
        if (!layer) return;
        const local = clamp((progress - i * span) / span);
        const last = i === words.length - 1;
        // Exponential zoom reads as flying forward through the word.
        const scale = last
          ? 0.4 * Math.pow(9, Math.min(local, 0.55) / 0.55)
          : 0.3 * Math.pow(60, local);
        const fadeIn = clamp(local / 0.12);
        const fadeOut = last
          ? 1 - clamp((local - 0.7) / 0.25)
          : 1 - clamp((local - 0.62) / 0.3);
        const opacity = progress >= i * span ? fadeIn * fadeOut : 0;
        layer.style.opacity = opacity.toFixed(3);
        layer.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
        layer.style.filter = `blur(${(clamp((local - 0.5) / 0.4) * (last ? 0 : 8)).toFixed(2)}px)`;
      });

      const index = Math.min(
        words.length - 1,
        Math.floor(progress * words.length),
      );
      if (index !== lastWord && progress > 0.02 && progress < 0.98) {
        lastWord = index;
        if (counter.current)
          counter.current.textContent = `${String(index + 1).padStart(2, "0")} / ${String(words.length).padStart(2, "0")}`;
        playSound("key-tick");
      }

      // The final word dissolves into a field of glyphs.
      const dissolve = clamp((progress - (1 - span * 0.45)) / (span * 0.4));
      if (melt.current) {
        melt.current.style.opacity = (
          dissolve *
          (1 - clamp((progress - 0.97) / 0.03))
        ).toFixed(3);
        if (dissolve > 0 && dissolve < 1) {
          let out = "";
          for (let r = 0; r < meltRows; r += 1) {
            for (let c = 0; c < meltCols; c += 1) {
              const seed = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
              const noise = seed - Math.floor(seed);
              const level = clamp(dissolve * 1.6 - noise * 0.9 - r * 0.03);
              out += ramp[Math.floor(level * (ramp.length - 1))];
            }
            out += "\n";
          }
          melt.current.textContent = out;
        }
      }
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      watcher.disconnect();
    };
  }, []);

  return (
    <div className={styles.manifesto} ref={root}>
      <div className={styles.stage}>
        <p className={styles.kicker}>manifesto</p>
        <h2 className="sr-only">Everything here is text.</h2>
        {words.map((word, i) => (
          <span
            key={word}
            aria-hidden="true"
            className={
              i === words.length - 1
                ? `${styles.word} ${styles.final}`
                : styles.word
            }
            ref={(node) => {
              layers.current[i] = node;
            }}
          >
            {word}
          </span>
        ))}
        <pre className={styles.melt} ref={melt} aria-hidden="true" />
        <span className={styles.counter} ref={counter} aria-hidden="true">
          01 / 04
        </span>
        <span className={styles.hint} aria-hidden="true">
          keep scrolling
        </span>
      </div>
    </div>
  );
}
