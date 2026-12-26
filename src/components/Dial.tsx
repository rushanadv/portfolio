"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";
import { robotics } from "@/content/robotics";
import { site } from "@/content/site";
import { play } from "@/lib/sound";
import { stations, tuned } from "@/lib/stage";

const names: Record<string, string> = {
  hero: site.name,
  about: "About me",
  choose: "Choose",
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
/** Pixels between two stations. */
const gap = 56;

/** A radio dial for the whole page: scrolling tunes it, and tuning it scrolls. */
export function Dial({ to }: { to: (y: number, glide: boolean) => void }) {
  const band = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [count, setCount] = useState(0);
  const [name, setName] = useState(site.name);

  useEffect(() => {
    let last = -1;
    let place = NaN;
    const tick = () => {
      const at = tuned();
      if (at === place) return;
      place = at;
      band.current!.style.setProperty("--at", `${(-at * gap).toFixed(1)}px`);
      const next = Math.round(at);
      if (next === last) return;
      const list = stations();
      if (!list[next]) return;
      if (last >= 0) void play("tick", 0.22);
      last = next;
      setNow(next);
      setCount(list.length);
      setName(names[list[next].id] ?? "");
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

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
    const box = element.getBoundingClientRect();
    const start = event.clientX;
    const from = tuned();
    let moved = false;
    element.setPointerCapture(event.pointerId);
    const drag = (event: PointerEvent) => {
      if (Math.abs(event.clientX - start) > 4) moved = true;
      if (moved) go(from - (event.clientX - start) / gap, false);
    };
    const end = (event: PointerEvent) => {
      element.removeEventListener("pointermove", drag);
      if (event.type === "pointerup")
        go(
          Math.round(
            moved
              ? from - (event.clientX - start) / gap
              : from + (event.clientX - box.left - box.width / 2) / gap,
          ),
        );
    };
    element.addEventListener("pointermove", drag);
    element.addEventListener("pointerup", end, { once: true });
    element.addEventListener("pointercancel", end, { once: true });
  };

  return (
    <div className="dial">
      <input
        type="range"
        aria-label="Go to a part of the page"
        aria-valuetext={name}
        min={0}
        max={Math.max(1, count - 1)}
        value={now}
        onChange={(event) => go(Number(event.target.value))}
      />
      <div ref={band} className="dial-band" onPointerDown={press} />
      <p aria-hidden="true">
        <span key={name}>{name}</span>
      </p>
    </div>
  );
}
