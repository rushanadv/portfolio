"use client";

import { useEffect, useRef, useState } from "react";

const glyphs = "01{}[]<>/#%+=$&";

/** Falling code glyphs behind a coming-soon word. Speeds up while the section is hovered. */
export function GlyphRain() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current;
    const host = node?.parentElement;
    if (!node || !host) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = node.getContext("2d");
    if (!context) return;
    const size = 14;
    let columns: number[] = [];
    let width = 0;
    let height = 0;
    const resize = () => {
      const ratio = Math.min(devicePixelRatio, 2);
      width = host.clientWidth;
      height = host.clientHeight;
      node.width = width * ratio;
      node.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Array.from(
        { length: Math.ceil(width / size) },
        () => Math.random() * -40,
      );
    };
    resize();
    const resizer = new ResizeObserver(resize);
    resizer.observe(host);
    let boost = 0;
    const hover = () => (boost = 1);
    host.addEventListener("pointerenter", hover);
    host.addEventListener("pointermove", hover);
    let visible = false;
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    watcher.observe(host);
    const color = () =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--phosphor")
        .trim() || "#7df";
    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (!visible || time - last < 55 - boost * 25) return;
      last = time;
      boost *= 0.94;
      context.fillStyle = "rgb(5 6 7 / 18%)";
      context.fillRect(0, 0, width, height);
      context.font = `${size}px monospace`;
      context.fillStyle = color();
      context.globalAlpha = 0.18 + boost * 0.55;
      columns.forEach((row, i) => {
        context.fillText(
          glyphs[Math.floor(Math.random() * glyphs.length)],
          i * size,
          row * size,
        );
        columns[i] =
          row * size > height && Math.random() > 0.96
            ? 0
            : row + 0.5 + boost * 1.4;
      });
      context.globalAlpha = 1;
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      watcher.disconnect();
      host.removeEventListener("pointerenter", hover);
      host.removeEventListener("pointermove", hover);
    };
  }, []);
  return <canvas className="soon-rain" ref={canvas} aria-hidden="true" />;
}

/** A progress bar that ticks up, stalls, then makes a joke about it. */
export function StackLoader() {
  const [value, setValue] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(37);
      return;
    }
    let timer = 0;
    let started = false;
    const run = () => {
      setValue((current) => {
        if (current >= 37) return 37;
        timer = window.setTimeout(run, 40 + Math.random() * 90);
        return Math.min(37, current + 1 + Math.floor(Math.random() * 3));
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) {
        started = true;
        run();
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);
  const filled = Math.round(value / 5);
  return (
    <div className="soon-loader" ref={root}>
      <code aria-label={`loading ${value} percent`}>
        loading… [{"#".repeat(filled)}
        {"-".repeat(20 - filled)}] {value}%
      </code>
      {value >= 37 && <small>{"// still learning"}</small>}
    </div>
  );
}

/** Types a git commit line, then shows the blinking HEAD. */
export function CommitLine() {
  const root = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const full = '$ git commit -m "coming soon"';
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(full);
      return;
    }
    let timer = 0;
    let started = false;
    const type = (count: number) => {
      setText(full.slice(0, count));
      if (count < full.length)
        timer = window.setTimeout(() => type(count + 1), 55);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started) {
        started = true;
        type(1);
      }
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className="soon-commit" ref={root}>
      <code aria-label={full}>
        {text}
        <span className="git-caret" aria-hidden="true">
          █
        </span>
      </code>
      {text === full && <small>[main (root-commit)] HEAD → main</small>}
    </div>
  );
}
