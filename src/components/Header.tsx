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
import { Dial } from "./Dial";
import { tuneTo } from "./Experience";
import { MusicButtons } from "./Music";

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
          0.12 +
          level *
            1.6 *
            Math.sin(((i + 0.5) / 16) * Math.PI) *
            (0.55 + 0.45 * Math.sin(time * (5 + (i % 5) * 1.7) + i * 1.3));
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
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      <span>Sound {on ? "on" : "off"}</span>
    </button>
  );
}

const links = [
  { href: "/work", label: "Work" },
  { href: "/#robotics", label: "Robotics" },
  { href: "/#proof", label: "Certificates" },
  { href: "/#contact", label: "Contact" },
];

/** A tab on the edge of the screen. Its links are always one press away. */
function Menu() {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const element = menu.current!;
    const close = (event: Event) => {
      if (!element.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        element.querySelector("summary")!.focus();
      } else if (element.contains(event.target as Node)) return;
      element.open = false;
    };
    window.addEventListener("keydown", close);
    window.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("pointerdown", close);
    };
  }, []);
  return (
    <details ref={menu} className="menu">
      <summary>
        <span aria-hidden="true" className="menu-dots" />
        Menu
      </summary>
      <nav
        aria-label="Main"
        onClick={(event) => {
          if ((event.target as Element).closest("a"))
            menu.current!.open = false;
        }}
      >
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
    </details>
  );
}

export function Header() {
  const pathname = usePathname();
  return (
    <header className="header">
      <Link href="/" className="header-name">
        {site.name}
      </Link>
      <div className="panel">
        {pathname === "/" && <Dial to={tuneTo} />}
        <SoundToggle />
        {/* The game has the screen to itself. */}
        {pathname !== "/robot" && <MusicButtons className="header-music" />}
      </div>
      <div className="edge">
        <Menu />
        {pathname !== "/robot" && (
          <Link href="/#contact" className="edge-write">
            Write to me
            <span aria-hidden="true">+</span>
          </Link>
        )}
      </div>
    </header>
  );
}
