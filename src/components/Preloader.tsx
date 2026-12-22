"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { scenes, sceneIndex } from "@/content/scenes";
import { site } from "@/content/site";
import { loaded, loadProgress, reveal } from "@/lib/loading";

const glyphs = "RSHNDVI0123456789{}()<>[]/=+*&#%$";
const glyph = () => glyphs[Math.floor(Math.random() * glyphs.length)];
const [first, last] = site.name.toUpperCase().split(" ");
const count = first.length + last.length;

const paper = { ground: "#f3efe9", ink: "#0b0a0d" };
/** The sheet runs through the colours of the site and ends as paper again. */
const sheets = [
  paper,
  ...["robotics", "docsdrive", "liferpg", "robot-arm"].map(
    (id) => scenes[sceneIndex(id)],
  ),
  paper,
];
/** Where each colour comes in from, as fractions of the screen. */
const sources = [
  [0, 1],
  [1, 0],
  [0, 0],
  [1, 1],
  [0.5, 0.5],
];

const word = (text: string) => (
  <span className="clip">
    <span>
      {[...text].map((letter, i) => (
        <i key={i}>
          <b>{letter}</b>
          <em />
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
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** The sheet of paper: tiles that turn over, and at the end come loose as characters. */
function layPaper(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")!;
  const ratio = Math.min(window.devicePixelRatio, 1.5);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const across = Math.max(8, Math.round(width / 74));
  const size = width / across;
  const down = Math.ceil(height / size);
  const tiles = Array.from({ length: across * down }, (_, n) => {
    const x = ((n % across) + 0.5) * size;
    const y = (Math.floor(n / across) + 0.5) * size;
    const chance = Math.random();
    return {
      x,
      y,
      chance,
      letter: glyph(),
      // When each colour gets here, from 0 to 1.
      turns: sources.map(
        ([sx, sy]) =>
          (Math.hypot(x - sx * width, y - sy * height) /
            Math.hypot(width, height)) *
            (sx === 0.5 ? 1.5 : 0.8) +
          chance * 0.16,
      ),
      // The sheet opens from the face outwards.
      opens:
        clamp(
          Math.hypot(x - width / 2, y - height * 0.45) /
            (Math.hypot(width, height) / 2),
        ) *
          0.55 +
        chance * 0.1,
    };
  });

  return (progress: number, open: number) => {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `800 ${size * 0.8}px ui-monospace, Menlo, Consolas, monospace`;
    for (const tile of tiles) {
      const { x, y, turns, chance } = tile;
      if (open > 0) {
        const gone = clamp((open - tile.opens) / 0.35);
        if (gone === 1) continue;
        const pull = gone * gone;
        context.save();
        context.translate(
          x + (width / 2 - x) * pull * 0.5,
          y + (height * 0.42 - y) * pull * 0.5 - Math.sin(gone * Math.PI) * 40,
        );
        context.rotate(pull * (chance - 0.5) * 5);
        const side = (size + 1) * Math.max(0, 1 - gone * 1.9);
        context.fillStyle = paper.ground;
        context.fillRect(-side / 2, -side / 2, side, side);
        if (gone > 0) {
          context.scale(1.2 - gone, 1.2 - gone);
          context.fillStyle = gone < 0.3 ? paper.ink : paper.ground;
          context.fillText(tile.letter, 0, 0);
        }
        context.restore();
        continue;
      }
      const place = progress * (sources.length + 0.05);
      let sheet = 0;
      let age = 1;
      for (let i = 0; i < turns.length; i++)
        if (place >= i + turns[i] && i + turns[i] >= sheet - 1) {
          sheet = i + 1;
          age = (place - i - turns[i]) / 0.3;
        }
      const now = sheets[sheet];
      if (age < 1) {
        context.fillStyle = sheets[sheet - 1].ground;
        context.fillRect(x - size / 2, y - size / 2, size + 1, size + 1);
      }
      const side = (size + 1) * Math.min(1, age * 1.8);
      context.fillStyle = now.ground;
      context.fillRect(x - side / 2, y - side / 2, side, side);
      if (age < 1) {
        if (Math.random() < 0.2) tile.letter = glyph();
        context.fillStyle = now.ink;
        context.fillText(tile.letter, x, y);
      }
    }
  };
}

/**
 * The site runs through its own colours while the name is struck letter by
 * letter as things really load, in the exact place it has on the page. Then the
 * paper falls apart into the characters that become the face.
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
    paint(0, 0);
    element.dataset.live = "";
    loaded("app");
    void document.fonts.ready.then(() => {
      align(element);
      loaded("fonts");
    });

    const letters = [...element.querySelectorAll("i")];
    const name = element.querySelector(".hero-name");
    const started = performance.now();
    let shown = 0;
    let set = -1;
    let tween: gsap.core.Tween | undefined;
    let jolt: gsap.core.Tween | undefined;

    const tick = (_: number, delta: number) => {
      const time = (performance.now() - started) / 1000;
      // Never faster than the eye can read, never longer than the visitor will wait.
      const goal = time > 2.4 ? 1 : Math.min(loadProgress(), time / 1.3);
      shown = Math.min(goal, shown + Math.max(0.004, (goal - shown) * 0.2));
      number.current!.textContent = String(Math.round(shown * 100));
      paint(shown, 0);

      const ready = Math.floor(shown * count + 0.001);
      if (ready !== set) {
        if (set >= 0)
          jolt = gsap.fromTo(
            name,
            { y: 12 },
            { y: 0, duration: 0.3, ease: "expo.out", overwrite: true },
          );
        set = ready;
        letters.forEach((letter, i) =>
          letter.toggleAttribute("data-set", i < ready),
        );
      }
      if (Math.floor(time * 12) !== Math.floor((time - delta / 1000) * 12))
        for (let i = ready; i < count; i++) {
          const loose = letters[i].lastElementChild as HTMLElement;
          loose.textContent = glyph();
          loose.style.setProperty("--h", (1 + Math.random() * 4).toFixed(2));
        }

      if (shown < 1) return;
      gsap.ticker.remove(tick);
      const sheetState = { open: 0 };
      tween = gsap.to(sheetState, {
        open: 1,
        duration: 1,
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
