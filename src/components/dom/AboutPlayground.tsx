"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { playSound } from "@/lib/audio";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

// Every line is drawn from facts already on this site.
const secrets: { text: string; x: number; y: number; r: number }[] = [
  { text: "7 hackathons and counting", x: 4, y: 10, r: -4 },
  { text: "team HeisenBugs", x: 52, y: 6, r: 3 },
  { text: "nyay.link: building now", x: 70, y: 30, r: -2 },
  { text: "learning GLSL", x: 8, y: 36, r: 5 },
  { text: "learning Three.js", x: 40, y: 48, r: -5 },
  { text: "dream: an Awwwards win", x: 60, y: 62, r: 2 },
  { text: "Delhi NCR, UTC+5:30", x: 6, y: 66, r: -3 },
  { text: "4 months in", x: 30, y: 82, r: 4 },
  { text: "everything is text", x: 66, y: 86, r: -4 },
  { text: "10+ projects shipped", x: 84, y: 14, r: 6 },
];

/** A dark layer with hidden lines that only show inside a flashlight around the cursor. */
export function AboutFlashlight() {
  const layer = useRef<HTMLDivElement>(null);
  const [hint, setHint] = useState(true);
  useEffect(() => {
    const node = layer.current;
    const host = node?.parentElement;
    if (!node || !host || !fine() || calm()) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = host.getBoundingClientRect();
        node.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        node.style.setProperty("--my", `${event.clientY - rect.top}px`);
        node.dataset.on = "true";
      });
      setHint(false);
    };
    const leave = () => {
      node.dataset.on = "false";
    };
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
    };
  }, []);
  return (
    <>
      <div className="about-secrets" ref={layer} aria-hidden="true">
        {secrets.map(({ text, x, y, r }) => (
          <span
            key={text}
            style={{ left: `${x}%`, top: `${y}%`, rotate: `${r}deg` }}
          >
            {text}
          </span>
        ))}
      </div>
      {hint && (
        <p className="about-hint" aria-hidden="true">
          move your cursor, something is hidden here ▸
        </p>
      )}
    </>
  );
}

/** The bio's words get pushed away from the cursor and spring back. */
export function MagneticBio() {
  useEffect(() => {
    if (!fine() || calm()) return;
    const section = document.getElementById("about");
    if (!section) return;
    const tokens = Array.from(
      section.querySelectorAll<HTMLElement>(".decrypt-token"),
    );
    const state = tokens.map(() => ({ x: 0, y: 0 }));
    const pointer = { x: -999, y: -999, active: false };
    const move = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    };
    const leave = () => {
      pointer.active = false;
    };
    section.addEventListener("pointermove", move, { passive: true });
    section.addEventListener("pointerleave", leave);
    let visible = false;
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    watcher.observe(section);
    const tick = () => {
      if (!visible) return;
      tokens.forEach((token, i) => {
        const rect = token.getBoundingClientRect();
        const s = state[i];
        let tx = 0;
        let ty = 0;
        if (pointer.active) {
          const dx = rect.left + rect.width / 2 - s.x - pointer.x;
          const dy = rect.top + rect.height / 2 - s.y - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          const force = Math.max(0, 1 - d / 120);
          tx = (dx / d) * force * 34;
          ty = (dy / d) * force * 34;
        }
        s.x += (tx - s.x) * 0.16;
        s.y += (ty - s.y) * 0.16;
        if (Math.abs(s.x) < 0.05 && Math.abs(s.y) < 0.05 && !tx && !ty) {
          if (token.style.transform) token.style.transform = "";
          return;
        }
        token.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(
          1,
        )}px) rotate(${(s.x * 0.5).toFixed(1)}deg)`;
      });
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      watcher.disconnect();
      section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerleave", leave);
      tokens.forEach((token) => (token.style.transform = ""));
    };
  }, []);
  return null;
}

const reels = [
  {
    label: "now",
    items: [
      "building nyay.link",
      "learning GLSL",
      "learning Three.js",
      "entering hackathons",
    ],
  },
  {
    label: "next",
    items: [
      "an Awwwards-level site",
      "wilder scroll magic",
      "better shaders",
      "bigger hackathons",
    ],
  },
  {
    label: "team",
    items: ["HeisenBugs", "BASH", "404: Team Not Found", "solo"],
  },
];
const rows = 4;

/** Three slot-machine reels that spin on entering view and on demand. */
export function FactReels() {
  const root = useRef<HTMLDivElement>(null);
  const columns = useRef<Array<HTMLDivElement | null>>([]);
  const spinning = useRef(false);
  const [ready, setReady] = useState(false);

  const spin = useRef(() => {});
  spin.current = () => {
    if (spinning.current) return;
    spinning.current = true;
    const quiet = calm();
    let done = 0;
    columns.current.forEach((column, i) => {
      if (!column) return;
      const height = column.firstElementChild?.clientHeight ?? 24;
      const target = Math.floor(Math.random() * rows);
      const stop = (rows * 3 + target) * height;
      gsap.fromTo(
        column,
        { y: 0 },
        {
          y: -stop,
          duration: quiet ? 0 : 1.3 + i * 0.45,
          ease: "power4.out",
          onComplete: () => {
            playSound("key-tick");
            done += 1;
            if (done === columns.current.length) spinning.current = false;
          },
        },
      );
    });
  };

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let first = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && first) {
          first = false;
          setReady(true);
          spin.current();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="about-reels" ref={root} data-ready={ready}>
      {reels.map(({ label, items }, i) => (
        <div className="reel" key={label}>
          <span className="reel-label">{label} →</span>
          <div
            className="reel-window"
            aria-label={`${label}: ${items.join(", ")}`}
          >
            <div
              className="reel-column"
              ref={(node) => {
                columns.current[i] = node;
              }}
              aria-hidden="true"
            >
              {Array.from({ length: rows * 4 }, (_, n) => (
                <span key={n}>{items[n % rows]}</span>
              ))}
            </div>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="reel-spin"
        onClick={() => spin.current()}
        onPointerEnter={() => playSound("key-tick")}
      >
        [ ↻ SPIN ]
      </button>
    </div>
  );
}
