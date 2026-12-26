"use client";

import Link from "next/link";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { site } from "@/content/site";
import { sign } from "@/lib/signature";
import {
  armSound,
  music,
  setSound,
  soundOn,
  subscribeSound,
} from "@/lib/sound";
import { Roll } from "./Roll";
import { Cord } from "./Cord";
import { tuneTo } from "./Experience";
import { MusicButtons } from "./Music";

function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundOn, () => true);
  const drop = useRef<HTMLSpanElement>(null);
  useEffect(armSound, []);
  useEffect(() => {
    if (!on) return;
    const element = drop.current!;
    const tick = () => {
      element.style.scale = (0.75 + music.bass * 0.75).toFixed(3);
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      element.style.scale = "";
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
      <span ref={drop} className="sound-drop" aria-hidden="true" />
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

/** The page floods from its corner, and the links are in it. */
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
        <span className="menu-open">Menu</span>
        <span className="menu-close">Close</span>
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

/** His own signature, as the pen on the last screen writes it. */
const { ink } = sign();
const name = ink
  .filter((_, i) => i % 4 === 0 || ink[i].down || ink[i + 1]?.down)
  .map(
    ({ x, y, down }) => `${down ? "M" : "L"}${Math.round(x)} ${Math.round(y)}`,
  )
  .join("")
  .replace(/^L/, "M");

export function Header() {
  // Not the pathname: when Vercel renews the home page it renders it as "/index",
  // and a header that differs from the browser's makes React throw the page away.
  const segment = useSelectedLayoutSegment();
  const game = segment === "robot";
  return (
    <header className="header">
      <Link href="/" className="header-name" aria-label={site.name}>
        <svg viewBox="-110 -310 1320 420" aria-hidden="true">
          <path d={name} />
        </svg>
      </Link>
      <div className="tools">
        <SoundToggle />
        {/* The game has the screen to itself. */}
        {!game && <MusicButtons className="header-music" />}
        {!game && (
          <Link href="/#contact" className="header-write">
            <Roll>Write to me</Roll>
          </Link>
        )}
        <Menu />
      </div>
      {segment === null && <Cord to={tuneTo} />}
    </header>
  );
}
