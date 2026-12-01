"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { reducedMotion, rewindToTop } from "@/lib/terminalEffects";
import { ClockTime } from "./ClockTime";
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

  return (
    <footer className={styles.footer}>
      <p
        className={styles.footerName}
        onPointerEnter={startScramble}
        onPointerLeave={stopScramble}
      >
        <span className="sr-only">{site.name}</span>
        <span aria-hidden="true">{name}</span>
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
