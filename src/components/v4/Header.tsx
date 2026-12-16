"use client";

import { site } from "@/content/site";
import { setSoundEnabled } from "@/lib/v4/sound";
import { useV4, sectionLabels, type V4Section } from "@/lib/v4/store";
import { LocalTime } from "./ContactBits";

const nav: V4Section[] = ["about", "work", "capabilities", "contact"];

export function Header() {
  const section = useV4((state) => state.section);
  const sound = useV4((state) => state.sound);
  return (
    <header className="v4-header">
      <a className="v4-wordmark" href="#hero" data-cursor="Top">
        {site.name}
      </a>
      <nav aria-label="Sections">
        {nav.map((id) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={section === id ? "location" : undefined}
          >
            {sectionLabels[id]}
          </a>
        ))}
      </nav>
      <div className="v4-header-end">
        <LocalTime short />
        <button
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
          {sound ? "On" : "Off"}
        </button>
      </div>
    </header>
  );
}
