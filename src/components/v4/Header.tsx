"use client";

import { usePathname } from "next/navigation";
import { site } from "@/content/site";
import { setSoundEnabled } from "@/lib/v4/sound";
import { useV4, sectionLabels, type V4Section } from "@/lib/v4/store";
import { LocalTime } from "./ContactBits";
import { useMagnetic } from "./useMagnetic";

const nav: V4Section[] = ["about", "work", "capabilities", "contact"];

export function Header() {
  const section = useV4((state) => state.section);
  const sound = useV4((state) => state.sound);
  const soundRef = useMagnetic<HTMLButtonElement>(8, 60);
  // On the home page links are in-page anchors; elsewhere they lead home.
  const home = usePathname() === "/";
  const current: V4Section | null = home ? section : "work";
  return (
    <header className="v4-header">
      <a
        className="v4-wordmark"
        href={home ? "#hero" : "/"}
        data-cursor={home ? "Top" : "Home"}
      >
        {site.name}
      </a>
      <nav aria-label="Sections">
        {nav.map((id) => (
          <a
            key={id}
            href={home ? `#${id}` : `/#${id}`}
            aria-current={
              current === id ? (home ? "location" : "page") : undefined
            }
          >
            {sectionLabels[id]}
          </a>
        ))}
      </nav>
      <div className="v4-header-end">
        <LocalTime short />
        <button
          ref={soundRef}
          type="button"
          className="v4-sound"
          aria-pressed={sound}
          aria-label="Sound"
          data-cursor={sound ? "Mute" : "Sound"}
          onClick={() => {
            setSoundEnabled(!sound);
            useV4.getState().setSound(!sound);
          }}
        >
          <span className="v4-bars" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span data-magnetic-label>{sound ? "On" : "Off"}</span>
        </button>
      </div>
    </header>
  );
}
