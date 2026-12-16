"use client";

import { useEffect } from "react";

const paintInterval = 100;

export function EyeFavicon() {
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const icon = document.createElement("link");
    icon.rel = "icon";
    icon.type = "image/png";
    icon.sizes.add("32x32");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let lastPaint = -Infinity;
    let drawnX = Infinity;
    let drawnY = Infinity;
    let x = 0;
    let y = 0;

    function paint() {
      timer = 0;
      if (document.hidden || (drawnX === x && drawnY === y)) return;
      if (performance.now() - lastPaint < paintInterval) {
        schedule();
        return;
      }
      drawnX = x;
      drawnY = y;

      ctx.fillStyle = "#0b0b0c";
      ctx.fillRect(0, 0, 32, 32);
      ctx.beginPath();
      ctx.moveTo(3, 16);
      ctx.quadraticCurveTo(16, 1, 29, 16);
      ctx.quadraticCurveTo(16, 31, 3, 16);
      ctx.closePath();
      ctx.fillStyle = "#ece9e2";
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      ctx.arc(16 + x, 16 + y, 5.5, 0, 2 * Math.PI);
      ctx.fillStyle = "#ff4f1f";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(16 + x, 16 + y, 2.5, 0, 2 * Math.PI);
      ctx.fillStyle = "#0b0b0c";
      ctx.fill();
      ctx.restore();
      icon.href = canvas.toDataURL("image/png");
      if (!icon.isConnected) document.head.append(icon);
      lastPaint = performance.now();
    }

    function schedule() {
      if (!timer && !document.hidden) {
        timer = window.setTimeout(
          paint,
          Math.max(
            0,
            Math.ceil(paintInterval - (performance.now() - lastPaint)),
          ),
        );
      }
    }

    const pointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || reduced.matches || document.hidden)
        return;
      x = Math.round(((event.clientX / innerWidth) * 2 - 1) * 5);
      y = Math.round(((event.clientY / innerHeight) * 2 - 1) * 3);
      if (x !== drawnX || y !== drawnY) schedule();
    };
    const reset = () => {
      x = y = 0;
      schedule();
    };
    const visible = () => {
      if (document.hidden) {
        window.clearTimeout(timer);
        timer = 0;
      } else reset();
    };

    paint();
    window.addEventListener("pointermove", pointer, { passive: true });
    document.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", visible);
    reduced.addEventListener("change", reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", pointer);
      document.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", visible);
      reduced.removeEventListener("change", reset);
      icon.remove();
    };
  }, []);

  return null;
}
