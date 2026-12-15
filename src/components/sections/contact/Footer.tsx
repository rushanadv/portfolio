"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { reducedMotion, rewindToTop } from "@/lib/terminalEffects";
import { ClockTime } from "../../ui/ClockTime";
import styles from "./terminal.module.css";

const glyphs = "#%@*+=?<>/0123456789";
const letters = Array.from(site.name);

export function Footer() {
  const [name, setName] = useState(site.name);
  const scramble = useRef<number | undefined>(undefined);

  function stopScramble() {
    clearInterval(scramble.current);
    setName(site.name);
  }

  function startScramble() {
    if (reducedMotion()) return;
    clearInterval(scramble.current);
    const start = performance.now();
    function frame() {
      const progress = (performance.now() - start) / 540;
      if (progress >= 1) {
        stopScramble();
        return;
      }
      setName(
        letters
          .map((letter, i) =>
            /\s/.test(letter) || i / letters.length < progress
              ? letter
              : glyphs[Math.floor(Math.random() * glyphs.length)],
          )
          .join(""),
      );
    }
    frame();
    scramble.current = window.setInterval(frame, 42);
  }

  useEffect(() => () => clearInterval(scramble.current), []);

  // Letters lean gently toward the cursor (up to 6px).
  const nameRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const node = nameRef.current;
    if (
      !node ||
      reducedMotion() ||
      !matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    const pointer = { x: 0, y: 0, active: false };
    const offsets: { x: number; y: number }[] = [];
    let frame = 0;
    let visible = false;
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    watcher.observe(node);
    const move = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    };
    const leave = () => {
      pointer.active = false;
    };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!visible) return;
      const letters = node.querySelectorAll<HTMLElement>("[data-letter]");
      letters.forEach((letter, i) => {
        const o = (offsets[i] ??= { x: 0, y: 0 });
        let tx = 0;
        let ty = 0;
        if (pointer.active) {
          const rect = letter.getBoundingClientRect();
          const dx = pointer.x - (rect.left + rect.width / 2);
          const dy = pointer.y - (rect.top + rect.height / 2);
          const d = Math.hypot(dx, dy) || 1;
          const pull = Math.max(0, 1 - d / 420) * 6;
          tx = (dx / d) * pull;
          ty = (dy / d) * pull;
        }
        o.x += (tx - o.x) * 0.08;
        o.y += (ty - o.y) * 0.08;
        letter.style.transform = `translate(${o.x.toFixed(2)}px, ${o.y.toFixed(2)}px)`;
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <footer className={styles.footer}>
      <p
        ref={nameRef}
        className={styles.footerName}
        onPointerEnter={startScramble}
        onPointerLeave={stopScramble}
      >
        <span className="sr-only">{site.name}</span>
        <span aria-hidden="true">
          {Array.from(name, (letter, i) => (
            <span data-letter key={i} style={{ display: "inline-block" }}>
              {letter === " " ? "\u00a0" : letter}
            </span>
          ))}
        </span>
      </p>
      <div className={styles.footerDetails}>
        <span>© 2026</span>
        <span>built with too much coffee &amp; GLSL</span>
        <span className={styles.footerClock} title={site.timeZone}>
          <ClockTime /> local
        </span>
        <a
          href="#hero"
          onClick={(event) => {
            if (
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            const url = new URL(location.href);
            url.hash = "";
            if (location.hash) history.replaceState(history.state, "", url);
            document.getElementById("hero")?.focus({ preventScroll: true });
            rewindToTop();
          }}
        >
          Rewind to top <span aria-hidden="true">↑</span>
        </a>
      </div>
    </footer>
  );
}
