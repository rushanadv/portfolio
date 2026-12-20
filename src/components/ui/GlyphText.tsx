"use client";

import { useEffect, useRef } from "react";

const glyphs = "01#%+*=<>/{}";

/**
 * A word built from glyph particles. The cursor scatters them; they spring home.
 * Canvas 2D, only animates while on screen, static under reduced motion.
 */
export function GlyphText({ text, label }: { text: string; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const node = canvas.current;
    const context = node?.getContext("2d");
    if (!node || !context) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const color = () =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--phosphor")
        .trim() || "#6cf6ff";

    type P = {
      hx: number;
      hy: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
      g: string;
    };
    let points: P[] = [];
    let width = 0;
    let height = 0;
    let cell = 8;

    const build = () => {
      const ratio = Math.min(devicePixelRatio, 2);
      const nextWidth = node.clientWidth;
      const nextHeight = node.clientHeight;
      if (!nextWidth || !nextHeight) return;
      width = nextWidth;
      height = nextHeight;
      node.width = width * ratio;
      node.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      // Sample the word from an offscreen render.
      const sample = document.createElement("canvas");
      sample.width = width;
      sample.height = height;
      const s = sample.getContext("2d");
      if (!s) return;
      const family =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--font-display")
          .trim() || "sans-serif";
      let size = height * 0.78;
      s.font = `900 ${size}px ${family}`;
      const measured = s.measureText(text).width;
      if (measured > width * 0.94) size *= (width * 0.94) / measured;
      s.font = `900 ${size}px ${family}`;
      s.textAlign = "center";
      s.textBaseline = "middle";
      s.fillText(text, width / 2, height / 2);
      cell = Math.max(6, Math.round(width / 170));
      const data = s.getImageData(0, 0, width, height).data;
      points = [];
      for (let y = 0; y < height; y += cell)
        for (let x = 0; x < width; x += cell)
          if (data[(y * width + x) * 4 + 3] > 128)
            points.push({
              hx: x,
              hy: y,
              x: x + (Math.random() - 0.5) * width * 0.6,
              y: y + (Math.random() - 0.5) * height * 2,
              vx: 0,
              vy: 0,
              g: glyphs[(x * 7 + y * 3) % glyphs.length],
            });
      if (calm) points.forEach((p) => ((p.x = p.hx), (p.y = p.hy)));
    };

    const pointer = { x: -999, y: -999 };
    const move = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };
    const leave = () => {
      pointer.x = -999;
      pointer.y = -999;
    };

    let visible = false;
    let frame = 0;
    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.fillStyle = color();
      context.font = `${cell * 1.25}px monospace`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      for (const p of points) {
        if (!calm) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 110 * 110) {
            const d = Math.sqrt(d2) || 1;
            const force = (1 - d / 110) * 6;
            p.vx += (dx / d) * force;
            p.vy += (dy / d) * force;
          }
          p.vx += (p.hx - p.x) * 0.06;
          p.vy += (p.hy - p.y) * 0.06;
          p.vx *= 0.82;
          p.vy *= 0.82;
          p.x += p.vx;
          p.y += p.vy;
        }
        const drift = Math.min(1, Math.hypot(p.x - p.hx, p.y - p.hy) / 60);
        context.globalAlpha = 0.55 + drift * 0.45;
        context.fillText(drift > 0.3 ? p.g : "#", p.x, p.y);
      }
      context.globalAlpha = 1;
    };
    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (visible) draw();
    };

    build();
    const resize = new ResizeObserver(() => build());
    resize.observe(node);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    watcher.observe(node);
    if (calm) draw();
    else {
      frame = requestAnimationFrame(loop);
      node.addEventListener("pointermove", move);
      node.addEventListener("pointerleave", leave);
    }
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      watcher.disconnect();
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
    };
  }, [text]);

  return (
    <div className="glyph-text">
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  );
}
