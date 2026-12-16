"use client";

import { StatusTicker } from "./StatusTicker";
import { useEffect, useRef } from "react";
import { site } from "@/content/site";
import { useSiteStore } from "@/store/useSiteStore";
import { scrollSignal } from "@/lib/lenis";
import { gsap } from "@/lib/gsap";
import { SectionLink } from "../ui/SectionLink";
import { CertVault } from "../sections/about/CertVault";
import { ClockTime } from "../ui/ClockTime";
import { SignalControls } from "./SignalControls";

const navigation = [
  ["about", "About"],
  ["work", "Work"],
  ["stack", "Stack"],
  ["experience", "Experience"],
  ["contact", "Contact"],
] as const;

function Clock() {
  return (
    <span className="clock">
      <span className="clock-dot" aria-hidden="true" />
      <ClockTime />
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

/** v3: the bottom bar steps aside while the visitor is moving through the page. */
function useScrollQuiet() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    const onScroll = () => {
      root.setAttribute("data-scrolling", "");
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => root.removeAttribute("data-scrolling"),
        1200,
      );
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
      root.removeAttribute("data-scrolling");
    };
  }, []);
}

export function Hud() {
  const active = useSiteStore((state) => state.activeSection);
  useScrollQuiet();

  return (
    <>
      <header className="hud hud-top">
        <SectionLink
          className="hud-logo"
          section="hero"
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
                data-decrypt={label}
                aria-current={active === id ? "location" : undefined}
              >
                {label}
              </SectionLink>
            ))}
            <CertVault nav />
          </nav>
          <SignalControls />
        </div>
      </header>
      <footer className="hud hud-bottom">
        <Clock />
        <StatusTicker />
        <ScrollMeter />
      </footer>
    </>
  );
}
