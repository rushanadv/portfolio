"use client";

import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { useSiteStore } from "@/store/useSiteStore";
import { themes, type Theme } from "@/lib/themes";
import { scrollSignal } from "@/lib/lenis";
import { gsap } from "@/lib/gsap";
import { playCue, stopCue } from "@/lib/audio";
import { SectionLink } from "./SectionLink";

const navigation = [
  ["about", "About"],
  ["work", "Work"],
  ["stack", "Stack"],
  ["experience", "Experience"],
  ["contact", "Contact"],
] as const;
const themeKeys = Object.keys(themes) as Theme[];

function Clock() {
  const display = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    const format = new Intl.DateTimeFormat("en-GB", {
      timeZone: site.timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    const update = () => {
      const now = new Date();
      if (!display.current) return;
      display.current.textContent = format.format(now);
      display.current.dateTime = now.toISOString();
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className="clock">
      <span className="clock-dot" aria-hidden="true" />
      <time ref={display}>--:--:--</time>
      <span className="clock-zone">{site.timeZone}</span>
    </span>
  );
}

function ScrollMeter() {
  const meter = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let last = -1;
    const update = () => {
      const progress = Math.round(scrollSignal.progress * 100);
      if (!meter.current || progress === last) return;
      const blocks = Math.floor(progress / 10);
      meter.current.textContent = `[${"#".repeat(blocks)}${"-".repeat(10 - blocks)}] ${String(progress).padStart(2, "0")}%`;
      last = progress;
    };
    gsap.ticker.add(update);
    return () => gsap.ticker.remove(update);
  }, []);

  return (
    <span className="scroll-meter">
      <span className="meter-label">SCROLL</span>
      <span ref={meter}>[----------] 00%</span>
    </span>
  );
}

export function Hud() {
  const theme = useSiteStore((state) => state.theme);
  const sound = useSiteStore((state) => state.soundOn);
  const active = useSiteStore((state) => state.activeSection);
  const setTheme = useSiteStore((state) => state.setTheme);
  const setSound = useSiteStore((state) => state.setSound);

  const cue = sound ? playCue : undefined;

  return (
    <>
      <header className="hud hud-top">
        <SectionLink
          className="hud-logo"
          section="hero"
          onFollow={cue}
          aria-label={`${site.initials}, home`}
        >
          <span>{site.initials}</span>
          <span className="hud-brand">SIGNAL</span>
        </SectionLink>
        <div className="hud-right">
          <nav aria-label="Portfolio sections">
            {navigation.map(([id, label]) => (
              <SectionLink
                key={id}
                section={id}
                aria-current={active === id ? "location" : undefined}
                onFollow={cue}
              >
                {label}
              </SectionLink>
            ))}
          </nav>
          <div className="hud-controls">
            <div className="themes" role="group" aria-label="Phosphor theme">
              {themeKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  className="theme-dot"
                  aria-label={themes[key].label}
                  aria-pressed={key === theme}
                  style={
                    { "--dot": themes[key].phosphor } as React.CSSProperties
                  }
                  onClick={() => {
                    setTheme(key);
                    if (sound) playCue();
                  }}
                >
                  <span />
                </button>
              ))}
            </div>
            <button
              type="button"
              className="sound"
              aria-label="Sound"
              aria-pressed={sound}
              onClick={() => {
                setSound(!sound);
                if (sound) stopCue();
                else playCue();
              }}
            >
              <span aria-hidden="true">{sound ? "♪" : "×"}</span>{" "}
              <span className="sound-label">SND {sound ? "ON" : "OFF"}</span>
            </button>
          </div>
        </div>
      </header>
      <footer className="hud hud-bottom">
        <Clock />
        <ScrollMeter />
      </footer>
    </>
  );
}
