"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { playSound } from "@/lib/audio";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

// Every line is drawn from facts already on this site.
const secrets: { text: string; x: number; y: number; r: number }[] = [
  { text: "7 certificates and counting", x: 4, y: 10, r: -4 },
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
          const force = Math.max(0, 1 - d / 90);
          tx = (dx / d) * force * 14;
          ty = (dy / d) * force * 14;
        }
        s.x += (tx - s.x) * 0.16;
        s.y += (ty - s.y) * 0.16;
        if (Math.abs(s.x) < 0.05 && Math.abs(s.y) < 0.05 && !tx && !ty) {
          if (token.style.transform) token.style.transform = "";
          return;
        }
        token.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(
          1,
        )}px) rotate(${(s.x * 0.25).toFixed(1)}deg)`;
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

const choices = {
  now: [
    "building nyay.link",
    "learning GLSL",
    "learning Three.js",
    "entering hackathons",
  ],
  next: [
    "an awwwards-level site",
    "wilder scroll work",
    "better shaders",
    "bigger hackathons",
  ],
};

function Roll({ items }: { items: string[] }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const roll = () => {
    const node = track.current;
    if (!node || busy.current) return;
    if (calm()) {
      setIndex((i) => (i + 1) % items.length);
      return;
    }
    busy.current = true;
    playSound("key-tick");
    gsap.fromTo(
      node,
      { yPercent: 0 },
      {
        yPercent: -50,
        duration: 0.42,
        ease: "power3.inOut",
        onComplete: () => {
          setIndex((i) => (i + 1) % items.length);
          gsap.set(node, { yPercent: 0 });
          busy.current = false;
        },
      },
    );
  };
  return (
    <span
      className="roll"
      onPointerEnter={roll}
      onFocus={roll}
      tabIndex={0}
      aria-live="polite"
    >
      <span className="roll-track" ref={track}>
        <span>{items[index]}</span>
        <span aria-hidden="true">{items[(index + 1) % items.length]}</span>
      </span>
    </span>
  );
}

/** One plain line of what's happening now and next; hovering a value rolls it. */
export function NowNext() {
  return (
    <p className="now-next">
      <span>now:</span> <Roll items={choices.now} />
      <span className="now-sep" aria-hidden="true">
        ·
      </span>
      <span>next:</span> <Roll items={choices.next} />
    </p>
  );
}
