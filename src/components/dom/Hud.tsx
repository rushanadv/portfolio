"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef } from "react";
import { site } from "@/content/site";
import { useSiteStore } from "@/store/useSiteStore";
import { scrollSignal } from "@/lib/lenis";
import { gsap } from "@/lib/gsap";
import { SectionLink } from "./SectionLink";
import { ClockTime } from "./ClockTime";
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

export function Hud() {
  const active = useSiteStore((state) => state.activeSection);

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
              <Fragment key={id}>
                <SectionLink
                  section={id}
                  aria-current={active === id ? "location" : undefined}
                >
                  {label}
                </SectionLink>
                {id === "work" && (
                  <Link
                    className="all-work-link"
                    href="/work"
                    aria-label="All projects"
                  >
                    [ALL]
                  </Link>
                )}
              </Fragment>
            ))}
          </nav>
          <SignalControls />
        </div>
      </header>
      <footer className="hud hud-bottom">
        <Clock />
        <ScrollMeter />
      </footer>
    </>
  );
}
