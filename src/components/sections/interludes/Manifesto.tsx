"use client";

import { useEffect, useRef } from "react";
import { negativeSignal } from "@/lib/negativeSignal";
import { themes } from "@/lib/themes";
import { useSiteStore } from "@/store/useSiteStore";
import { gsap } from "@/lib/gsap";
import { playSound } from "@/lib/audio";
import styles from "./manifesto.module.css";

// The site's own thesis, flown through one word at a time.
const words = ["EVERYTHING", "HERE", "IS", "TEXT."];
const ramp = " .:-=+*#%@";
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const dark = [5, 6, 7];
const weights = [0.2126, 0.7152, 0.0722];
const colors = Object.fromEntries(
  Object.entries(themes).map(([key, theme]) => [
    key,
    [1, 3, 5].map((i) => Number.parseInt(theme.phosphor.slice(i, i + 2), 16)),
  ]),
);

function darkInkAt(mix: number) {
  const rgb = colors[useSiteStore.getState().theme];
  return (
    rgb.reduce((luminance, channel, i) => {
      const srgb = (dark[i] + (channel - dark[i]) * mix) / 255;
      const linear =
        srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
      return luminance + weights[i] * linear;
    }, 0) > 0.18
  );
}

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
  const wipe = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    let visible = false;
    let dominant = false;
    let previousY = window.scrollY;
    let previous = -1;
    let direction = 1;
    let blend: gsap.core.Tween | undefined;
    let wipeAnimation: Animation | undefined;
    const configure = () => {
      node.dataset.motion = motion.matches ? "calm" : "full";
      previous = -1;
      if (motion.matches && wipeAnimation?.playState === "running")
        switchPolarity(dominant);
      if (motion.matches) {
        for (const layer of layers.current) layer?.removeAttribute("style");
        melt.current?.removeAttribute("style");
      }
    };
    configure();
    motion.addEventListener("change", configure);

    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    watcher.observe(node);

    function switchPolarity(active: boolean) {
      dominant = active;
      const calm = motion.matches || useSiteStore.getState().noFlash;
      html.toggleAttribute("data-negative", active);
      node!.dataset.polarityTransition = calm ? "fade" : "wipe";
      blend?.kill();
      wipeAnimation?.cancel();
      node!.dataset.transitioning = "";
      blend = gsap.to(negativeSignal, {
        invertMix: Number(active),
        duration: calm ? 0.9 : 0.45,
        ease: "power2.inOut",
        onUpdate: () => {
          const mix = negativeSignal.invertMix;
          node!.style.setProperty("--negative-mix", `${mix * 100}%`);
          node!.toggleAttribute("data-dark-ink", darkInkAt(mix));
        },
        onComplete: () => {
          delete node!.dataset.transitioning;
        },
      });
      if (!calm && wipe.current) {
        wipeAnimation = wipe.current.animate(
          [
            { transform: `translateY(${direction * -145}%)`, opacity: 0 },
            { opacity: 0.75, offset: 0.24 },
            { opacity: 0.75, offset: 0.75 },
            { transform: `translateY(${direction * 145}%)`, opacity: 0 },
          ],
          { duration: 450, easing: "cubic-bezier(0.22, 0.61, 0.36, 1)" },
        );
      }
    }

    const unsubscribe = useSiteStore.subscribe((state, before) => {
      if (
        state.noFlash &&
        !before.noFlash &&
        wipeAnimation?.playState === "running"
      )
        switchPolarity(dominant);
    });
    let lastWord = -1;
    const meltRows = 9;
    const meltCols = 64;

    const tick = () => {
      const y = window.scrollY;
      if (y !== previousY) direction = y > previousY ? 1 : -1;
      previousY = y;
      if (!visible && !dominant) return;
      const rect = node.getBoundingClientRect();
      const coverage =
        Math.max(
          0,
          Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top),
        ) / innerHeight;
      const active =
        useSiteStore.getState().introState === "live" &&
        coverage > (dominant ? 0.48 : 0.54);
      if (active !== dominant) switchPolarity(active);
      if (!visible || motion.matches) return;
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
        // A visible word keeps solid ink on the negative palette.
        const visibleOpacity = dominant ? Number(opacity >= 0.45) : opacity;
        layer.style.opacity = visibleOpacity.toFixed(3);
        layer.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
        layer.style.filter = dominant
          ? "none"
          : `blur(${(clamp((local - 0.5) / 0.4) * (last ? 0 : 8)).toFixed(2)}px)`;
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
      unsubscribe();
      motion.removeEventListener("change", configure);
      blend?.kill();
      wipeAnimation?.cancel();
      html.removeAttribute("data-negative");
      node.removeAttribute("data-dark-ink");
      delete node.dataset.transitioning;
      negativeSignal.invertMix = 0;
    };
  }, []);

  return (
    <div className={styles.manifesto} ref={root} data-manifesto="">
      <div className={styles.stage}>
        <div ref={wipe} className={styles.wipe} aria-hidden="true">
          {["#%+", "=01", "#/=", "+-:"].map((row) => (
            <span key={row}>{row.repeat(80)}</span>
          ))}
        </div>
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
