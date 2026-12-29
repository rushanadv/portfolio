"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { scenes, sceneIndex } from "@/content/scenes";
import { site } from "@/content/site";
import { loaded, loadProgress, reveal } from "@/lib/loading";

const [first, last] = site.name.toUpperCase().split(" ");
const letters = first + last;
const count = letters.length;

const paper = { ground: "#f3efe9", ink: "#0b0a0d" };
/** The sheet runs through the colours of the site and ends as paper again. */
const sheets = [
  paper,
  ...["robotics", "docsdrive", "liferpg", "robot-arm"].map(
    (id) => scenes[sceneIndex(id)],
  ),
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
 * The sheet of paper, in tiles. Each colour spreads over it as one ring from the
 * middle, and at the end the paper opens in the same ring.
 */
function layPaper(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")!;
  const ratio = Math.min(window.devicePixelRatio, 1.5);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  // An odd number, so that one tile lies exactly in the middle.
  const across = Math.max(4, Math.round(width / 148)) * 2 + 1;
  const size = width / across;
  const cx = width * middle.x;
  const cy = height * middle.y;
  const above = Math.ceil(cy / size - 0.5);
  const down = above + 1 + Math.ceil((height - cy) / size - 0.5);
  const far = Math.hypot(cx, Math.max(cy, height - cy));
  const tiles = Array.from({ length: across * down }, (_, n) => {
    const column = n % across;
    const row = Math.floor(n / across);
    const x = (column + 0.5) * size;
    const y = cy + (row - above) * size;
    return {
      x,
      y,
      away: Math.hypot(x - cx, y - cy) / far,
      // The rows spell the name, every other one half a name further.
      letter: letters[(column + (row % 2) * first.length) % count],
    };
  });

  /** `clear` says where big type stands: no small letters there. */
  return (
    progress: number,
    open: number,
    clear: (x: number, y: number, margin: number) => boolean,
  ) => {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `800 ${size * 0.62}px ui-monospace, Menlo, Consolas, monospace`;
    for (const { x, y, away, letter } of tiles) {
      if (open > 0) {
        const gone = clamp((open - away * 0.62) / 0.38);
        if (gone === 1) continue;
        // The tile shrinks to nothing and leaves its letter, which the face draws in.
        const pull = gone * gone * 0.45;
        const side = (size + 1) * Math.max(0, 1 - gone * 2.2);
        context.fillStyle = paper.ground;
        context.fillRect(x - side / 2, y - side / 2, side, side);
        const tx = x + (cx - x) * pull;
        const ty = y + (cy - y) * pull;
        if (gone > 0 && !clear(tx, ty, size * 0.4)) {
          context.save();
          context.translate(tx, ty);
          context.scale(1 - gone, 1 - gone);
          context.fillStyle = gone < 0.2 ? paper.ink : paper.ground;
          context.fillText(letter, 0, 0);
          context.restore();
        }
        continue;
      }
      // One ring at a time: the next leaves as the last one reaches the corners.
      const place = progress * (turns + 0.05) - away * 0.74 - 0.04;
      const sheet = Math.max(0, Math.min(turns, Math.floor(place) + 1));
      const age = sheet ? (place - sheet + 1) / 0.24 : 1;
      const now = sheets[sheet];
      if (age < 1) {
        context.fillStyle = sheets[sheet - 1].ground;
        context.fillRect(x - size / 2, y - size / 2, size + 1, size + 1);
      }
      const side = (size + 1) * Math.min(1, age * 1.6);
      context.fillStyle = now.ground;
      context.fillRect(x - side / 2, y - side / 2, side, side);
      if (age < 1 && !clear(x, y, size * 0.4)) {
        // The letter is printed with the tile and fades into the new colour.
        context.globalAlpha = Math.min(1, age * 5, (1 - age) * 2.5);
        context.fillStyle = now.ink;
        context.fillText(letter, x, y);
        context.globalAlpha = 1;
      }
    }
  };
}

/**
 * One ring after another takes the site through its own colours while a wave
 * writes the name from left to right as things really load, in the exact place
 * it has on the page. Then the paper opens from the same middle onto the face.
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
    const paint = layPaper(sheet.current!);
    let spots: Spot[] = [];
    let head = 0;
    const top = [...element.querySelectorAll(".loader-top p")].map((p) =>
      p.getBoundingClientRect(),
    );
    const clear = (x: number, y: number, margin: number) => {
      const inside = (
        box: { left: number; right: number },
        { top, bottom }: { top: number; bottom: number },
      ) =>
        x > box.left - margin &&
        x < box.right + margin &&
        y > top - margin &&
        y < bottom + margin;
      return (
        top.some((box) => inside(box, box)) ||
        spots.some((spot, i) =>
          inside(spot, i >= head - 1 && i < head + reach ? spot : spot.line),
        )
      );
    };
    paint(0, 0, clear);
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
      paint(shown, 0, clear);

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
        duration: 0.95,
        delay: 0.12,
        ease: "none",
        onStart: () => {
          element.dataset.open = "";
          reveal();
        },
        onUpdate: () => paint(1, sheetState.open, clear),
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
        <p className="hero-line">Setting the type</p>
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
