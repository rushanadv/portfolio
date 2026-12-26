"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { robotics } from "@/content/robotics";
import { site } from "@/content/site";
import { music, play } from "@/lib/sound";
import { stage, stations, tuned } from "@/lib/stage";

const names: Record<string, string> = {
  hero: site.name,
  about: "About me",
  commits: "A year of commits",
  robotics: "Robotics",
  "line-follower": robotics[0].title,
  "robot-arm": robotics[1].title,
  combat: robotics[2].title,
  duel: "The fight",
  proof: "Certificates",
  contact: "Contact",
  ...Object.fromEntries(site.projects.map(({ slug, title }) => [slug, title])),
};
const ease = (rate: number, delta: number) => 1 - Math.exp(-rate * delta);
/** The line of the drip, inside its strip. */
const middle = 40;
/** The first stop is below the menu. */
const top = 92;

/**
 * One drip of metal runs down the edge of the page. Its tip is where the visitor
 * is: it falls long when the page moves, gathers when it rests, and swells with
 * the music.
 */
export function Cord({ to }: { to: (y: number, glide: boolean) => void }) {
  const strip = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const [now, setNow] = useState(0);
  const [count, setCount] = useState(0);
  const [name, setName] = useState(site.name);

  useEffect(() => {
    const element = strip.current!;
    let long = 1;
    const size = new ResizeObserver(() => (long = element.clientHeight));
    size.observe(element);
    let last = -1;
    let before = 0;
    let run = 0;
    let swell = 0;
    let quiet = 9;
    const tick = (time: number, deltaMs: number) => {
      const delta = Math.min(deltaMs / 1000, 0.04);
      const list = stations();
      if (!list.length) return;
      const at = tuned();
      const speed = (at - before) / Math.max(delta, 0.001);
      before = at;
      run += (Math.max(-1, Math.min(1, speed * 0.35)) - run) * ease(7, delta);
      swell += ((music.playing ? music.bass : 0) - swell) * ease(10, delta);
      const share = at / Math.max(1, list.length - 1);
      const y = top + (long - top) * share;
      // Thin at the top, wider towards the tip, which is round and heavy.
      const r = 4.6 * (1 - Math.abs(run) * 0.3) + swell * 2.2;
      const neck = 1.1 + share * 0.5;
      const tail = 26 + Math.abs(run) * 70 + Math.sin(time * 1.6) * 3;
      const at0 = (n: number) => n.toFixed(2);
      const side = (s: number) => ({
        thin: at0(middle + 0.55 * s),
        neck: at0(middle + neck * s),
        full: at0(middle + r * s),
      });
      const [a, b] = [side(-1), side(1)];
      const [high, near] = [at0(y - tail), at0(y - tail * 0.32)];
      line.current!.setAttribute(
        "d",
        `M${a.thin} 0L${a.neck} ${high}C${a.neck} ${near} ${a.full} ${at0(y - r * 1.2)} ${a.full} ${at0(y)}` +
          `A${at0(r)} ${at0(r)} 0 0 0 ${b.full} ${at0(y)}C${b.full} ${at0(y - r * 1.2)} ${b.neck} ${near} ${b.neck} ${high}L${b.thin} 0Z`,
      );
      label.current!.style.transform = `translateY(${at0(y)}px)`;

      // The name shows while the page moves, then gets out of the way.
      quiet = Math.abs(speed) > 0.02 ? 0 : quiet + delta;
      element.toggleAttribute("data-moving", quiet < 1.1 && stage.entered);
      const next = Math.round(at);
      if (next === last && count === list.length) return;
      if (last >= 0 && next !== last) void play("tick", 0.22);
      last = next;
      setNow(next);
      setCount(list.length);
      setName(names[list[next]?.id] ?? "");
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      size.disconnect();
    };
  }, [count]);

  const go = (index: number, glide = true) => {
    const list = stations();
    const k = Math.max(0, Math.min(list.length - 1, index));
    const low = Math.floor(k);
    const [a, b] = [list[low], list[Math.min(list.length - 1, low + 1)]];
    if (a) to(a.y + (b.y - a.y) * (k - low), glide);
  };

  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button) return;
    const element = event.currentTarget;
    const box = strip.current!.getBoundingClientRect();
    const start = event.clientY;
    let moved = false;
    element.setPointerCapture(event.pointerId);
    const place = (y: number) =>
      ((y - box.top - top) / (box.height - top)) * (stations().length - 1);
    const drag = (event: PointerEvent) => {
      if (Math.abs(event.clientY - start) > 4) moved = true;
      if (moved) go(place(event.clientY), false);
    };
    const end = (event: PointerEvent) => {
      element.removeEventListener("pointermove", drag);
      if (event.type === "pointerup") go(Math.round(place(event.clientY)));
    };
    element.addEventListener("pointermove", drag);
    element.addEventListener("pointerup", end, { once: true });
    element.addEventListener("pointercancel", end, { once: true });
  };

  return (
    <div className="cord" ref={strip}>
      <input
        type="range"
        aria-label="Go to a part of the page"
        aria-valuetext={name}
        min={0}
        max={Math.max(1, count - 1)}
        value={now}
        onChange={(event) => go(Number(event.target.value))}
      />
      <svg aria-hidden="true">
        <path ref={line} />
      </svg>
      <div className="cord-grip" onPointerDown={press} />
      <span ref={label} className="cord-name" aria-hidden="true">
        <b key={name}>{name}</b>
      </span>
    </div>
  );
}
