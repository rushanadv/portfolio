"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { red, scenes, sceneIndex } from "@/content/scenes";
import { site } from "@/content/site";
import { loaded, loadProgress, reveal } from "@/lib/loading";

const [first, last] = site.name.toUpperCase().split(" ");
const letters = first + last;
const count = letters.length;

const paper = scenes[sceneIndex("hero")];
/** The paint turns dark and light as the site does, and ends as the first screen. */
const sheets = [
  paper,
  ...["docsdrive", "vaani", "liferpg"].map((id) => scenes[sceneIndex(id)]),
  paper,
];
const turns = sheets.length - 1;
/** Everything starts here, where the face is about to appear. */
const middle = { x: 0.5, y: 0.42 };
/** How many letters the wave that writes the name is long. */
const reach = 4.5;

const word = (text: string) => (
  <span className="clip">
    <span>
      {[...text].map((letter, i) => (
        <i key={i}>
          <b>{letter}</b>
        </i>
      ))}
    </span>
  </span>
);

/** Letters in boxes of their own lose their kerning: put each where the page has it. */
function align(element: HTMLElement) {
  const boxes = (root: Element | null) => {
    const found: DOMRect[] = [];
    if (!root) return found;
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let text = texts.nextNode(); text; text = texts.nextNode())
      for (let i = 0; i < text.nodeValue!.length; i++) {
        if (!text.nodeValue![i].trim()) continue;
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        found.push(range.getBoundingClientRect());
      }
    return found;
  };
  element.dataset.measure = "";
  const goal = boxes(document.getElementById("hero-name"));
  const letters = [...element.querySelectorAll<HTMLElement>("i")];
  const now = letters.map((letter) => boxes(letter.firstElementChild)[0]);
  if (goal.length === letters.length)
    letters.forEach((letter, i) => {
      letter.style.left = `${goal[i].left - now[i].left}px`;
      letter.style.top = `${goal[i].top - now[i].top}px`;
    });
  delete element.dataset.measure;

  // How tall the wave may get: up to the number, or down to the end of the screen
  // for a second line, so it never runs over the line above.
  const top = element.querySelector(".loader-top p:last-child span")!;
  const ceiling = top.getBoundingClientRect().bottom;
  const cap = parseFloat(getComputedStyle(letters[0]).fontSize) * 0.7;
  const spots = letters.map((letter) => letter.getBoundingClientRect());
  return spots.map((spot, i) => {
    const base = spot.top + spot.height * 0.88;
    const hangs = spot.top > spots[0].top + cap / 2;
    const room = hangs
      ? window.innerHeight - 12 - (base - cap)
      : base - ceiling - cap * 0.25;
    const peak = Math.max(1.3, Math.min(3.6, room / cap));
    const from = hangs ? 0.88 - cap / spot.height : 0.88;
    letters[i].style.setProperty("--peak", peak.toFixed(2));
    letters[i].style.setProperty("--from", `${(from * 100).toFixed(1)}%`);
    return {
      left: spot.left,
      right: spot.right,
      top: hangs ? base - cap : base - cap * peak,
      bottom: hangs ? base - cap + cap * peak : base,
      line: { top: base - cap, bottom: base },
      peak,
    };
  });
}

type Spot = ReturnType<typeof align>[number];

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/**
 * The sheet of paint. Each colour wells up in the middle and floods the one
 * before it, and at the end the paint opens in the same way.
 */
function layPaint(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")!;
  const ratio = Math.min(window.devicePixelRatio, 1.5);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const cx = width * middle.x;
  const cy = height * middle.y;
  const far = Math.hypot(cx, Math.max(cy, height - cy)) * 1.22;
  const steps = 96;

  /** A pool whose edge swells and lags, and grows calmer as it gets large. */
  const pool = (size: number, seed: number, to: Path2D | string[]) => {
    const wild = 0.2 * (1 - size * 0.55);
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const wave =
        Math.sin(angle * 3 + seed * 2.1 + size * 2) * 0.5 +
        Math.sin(angle * 5 - seed * 1.3 - size * 3) * 0.3 +
        Math.sin(angle * 9 + seed + size * 4) * 0.2;
      const reach = Math.max(0, size * far * (1 + wave * wild));
      const x = cx + Math.cos(angle) * reach;
      const y = cy + Math.sin(angle) * reach;
      if (Array.isArray(to))
        to.push(`${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`);
      else if (i) to.lineTo(x, y);
      else to.moveTo(x, y);
    }
  };
  const ease = (n: number) => n * n * (3 - 2 * n);

  return (progress: number, open: number) => {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (open > 0) {
      // The whole loader is cut open, so the name goes with its paint.
      const hole = [`M0 0H${width}V${height}H0Z`];
      pool(ease(open), 4, hole);
      canvas.parentElement!.style.clipPath = `path(evenodd, "${hole.join("")}Z")`;
      context.fillStyle = paper.ground;
      context.fillRect(0, 0, width, height);
      return;
    }
    context.fillStyle = sheets[0].ground;
    context.fillRect(0, 0, width, height);
    for (let i = 1; i <= turns; i++) {
      // One pool at a time: the next wells up as the last one reaches the corners.
      const age = clamp((progress * (turns + 0.35) - (i - 1)) / 1.25);
      if (!age) break;
      // Red runs ahead of every pool, as its wet edge.
      for (const [colour, size] of [
        [red.ground, ease(age) * 1.04 + 0.012],
        [sheets[i].ground, ease(age)],
      ] as const) {
        context.fillStyle = colour;
        const shape = new Path2D();
        pool(size, i, shape);
        context.fill(shape);
      }
    }
  };
}

/**
 * One colour after another takes the site through its own colours while a wave
 * writes the name from left to right as things really load, in the exact place
 * it has on the page. Then the paint opens from the same middle onto the face.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const element = root.current;
    if (!element || !html.classList.contains("loading")) {
      setGone(true);
      return;
    }
    const paint = layPaint(sheet.current!);
    let spots: Spot[] = [];
    let head = 0;
    paint(0, 0);
    element.dataset.live = "";
    loaded("app");
    void document.fonts.ready.then(() => {
      spots = align(element);
      loaded("fonts");
    });

    const boxes = [...element.querySelectorAll("i")];
    const name = element.querySelector(".hero-name");
    const started = performance.now();
    let shown = 0;
    let set = -1;
    let tween: gsap.core.Tween | undefined;
    let jolt: gsap.core.Tween | undefined;

    const tick = () => {
      const time = (performance.now() - started) / 1000;
      // Never faster than the eye can read, never longer than the visitor will wait.
      const goal = time > 2.4 ? 1 : Math.min(loadProgress(), time / 1.5);
      shown = Math.min(goal, shown + Math.max(0.004, (goal - shown) * 0.2));
      number.current!.textContent = String(Math.round(shown * 100));
      head = shown * count + 0.001;
      paint(shown, 0);

      const ready = Math.floor(head);
      if (ready !== set) {
        if (set >= 0)
          jolt = gsap.fromTo(
            name,
            { y: 12 },
            { y: 0, duration: 0.3, ease: "expo.out", overwrite: true },
          );
        set = ready;
        boxes.forEach((letter, i) =>
          letter.toggleAttribute("data-set", i < ready),
        );
      }
      // The wave: a letter grows as its turn comes, and is tallest when struck.
      for (let i = ready; i < Math.min(count, ready + reach + 1); i++) {
        const grown = clamp(1 - (i + 1 - head) / reach);
        const peak = spots[i]?.peak ?? 2;
        boxes[i].style.setProperty("--h", (peak * grown ** 1.4).toFixed(3));
      }

      if (shown < 1) return;
      gsap.ticker.remove(tick);
      const sheetState = { open: 0 };
      tween = gsap.to(sheetState, {
        open: 1,
        duration: 1.05,
        delay: 0.12,
        ease: "none",
        onStart: () => {
          element.dataset.open = "";
          reveal();
        },
        onUpdate: () => paint(1, sheetState.open),
        onComplete: () => setGone(true),
      });
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      tween?.kill();
      jolt?.kill();
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={root} className="loader" aria-hidden="true">
      <canvas ref={sheet} />
      <div className="loader-top">
        <p className="hero-line">Melting it down</p>
        <p className="loader-count">
          <span ref={number}>0</span>
        </p>
      </div>
      <p className="hero-name">
        {word(first)} {word(last)}
      </p>
      <div className="loader-foot" />
    </div>
  );
}
