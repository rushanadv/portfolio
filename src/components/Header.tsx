"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { site } from "@/content/site";
import {
  armSound,
  readLevel,
  setSound,
  soundOn,
  subscribeSound,
} from "@/lib/sound";
import { Roll } from "./Roll";
import { openStation } from "./Station";

function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);
  const bars = useRef<HTMLSpanElement>(null);
  useEffect(armSound, []);
  useEffect(() => {
    if (!on) return;
    const element = bars.current!;
    const tick = (time: number) => {
      const level = readLevel();
      [...element.children].forEach((bar, i) => {
        const height =
          0.2 + level * 1.5 * (0.6 + 0.4 * Math.sin(time * (5 + i * 1.7) + i));
        (bar as HTMLElement).style.scale = `1 ${Math.min(1, height)}`;
      });
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      for (const bar of element.children) (bar as HTMLElement).style.scale = "";
    };
  }, [on]);
  return (
    <button
      type="button"
      className="sound"
      data-sound=""
      aria-pressed={on}
      onClick={() => setSound(!on)}
    >
      <span ref={bars} className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      Sound {on ? "on" : "off"}
    </button>
  );
}

const links = [
  { href: "/work", label: "Work" },
  { href: "/#robotics", label: "Robotics" },
  { href: "/#proof", label: "Certificates" },
  { href: "/#contact", label: "Contact" },
];

export function Header() {
  const pathname = usePathname();
  return (
    <header className="header">
      <Link href="/" className="header-name">
        {site.name}
      </Link>
      <nav aria-label="Main">
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={
              href === "/work" && pathname.startsWith("/work")
                ? "page"
                : undefined
            }
          >
            <Roll>{label}</Roll>
          </Link>
        ))}
      </nav>
      <div className="header-sound">
        {/* The game has the screen to itself. */}
        {pathname !== "/robot" && (
          <button type="button" aria-haspopup="dialog" onClick={openStation}>
            <Roll>Songs</Roll>
          </button>
        )}
        <SoundToggle />
      </div>
    </header>
  );
}
