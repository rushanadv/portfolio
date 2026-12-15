"use client";

import { useEffect, useRef, useState } from "react";
import { playSound } from "@/lib/audio";
import { useSiteStore } from "@/store/useSiteStore";

const idleAfter = 30000;
const logo = ["╔═╗╦╔═╗╔╗╔╔═╗╦  ", "╚═╗║║ ╦║║║╠═╣║  ", "╚═╝╩╚═╝╝╚╝╩ ╩╩═╝"].join(
  "\n",
);
const colors = [
  "#6cf6ff",
  "#ff2e88",
  "#ffd23f",
  "#3fffb0",
  "#b06bff",
  "#ff7a3a",
];

/** After a long idle, a bouncing logo screensaver. Any input wakes the site. */
export function Screensaver() {
  const live = useSiteStore((state) => state.introState === "live");
  const [active, setActive] = useState(false);
  const [corners, setCorners] = useState(0);
  const box = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!live || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        // Stay out of the way of open dialogs and hidden tabs.
        if (document.hidden || document.querySelector("dialog[open]")) arm();
        else setActive(true);
      }, idleAfter);
    };
    const wake = () => {
      setActive(false);
      arm();
    };
    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
      "scroll",
    ];
    events.forEach((name) =>
      window.addEventListener(name, wake, { passive: true }),
    );
    arm();
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, wake));
    };
  }, [live]);

  useEffect(() => {
    if (!active) return;
    const node = box.current;
    if (!node) return;
    let x = Math.random() * (innerWidth - 300);
    let y = Math.random() * (innerHeight - 120);
    let vx = 2.2;
    let vy = 1.7;
    let color = 0;
    let frame = 0;
    const tick = () => {
      const w = node.offsetWidth;
      const h = node.offsetHeight;
      x += vx;
      y += vy;
      let hitX = false;
      let hitY = false;
      if (x <= 0 || x + w >= innerWidth) {
        vx *= -1;
        x = Math.max(0, Math.min(innerWidth - w, x));
        hitX = true;
      }
      if (y <= 0 || y + h >= innerHeight) {
        vy *= -1;
        y = Math.max(0, Math.min(innerHeight - h, y));
        hitY = true;
      }
      if (hitX || hitY) {
        color = (color + 1) % colors.length;
        node.style.color = colors[color];
        node.style.textShadow = `0 0 18px ${colors[color]}`;
      }
      if (hitX && hitY) {
        setCorners((n) => n + 1);
        playSound("hire-me-fireworks");
      }
      node.style.transform = `translate(${x}px, ${y}px)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  if (!active) return null;
  return (
    <div className="screensaver" aria-hidden="true">
      <pre ref={box} className="screensaver-logo">
        {logo}
      </pre>
      <p className="screensaver-note">
        signal idle · move to wake
        {corners > 0 && <b> · corner hits: {corners}</b>}
      </p>
    </div>
  );
}
