"use client";

import { useLayoutEffect, useRef } from "react";
import { site } from "@/content/site";
import { gsap } from "@/lib/gsap";
import { clearIgnition, ignition, ignitionTimeline } from "./ignitionTimeline";

export function Ignition({
  short,
  skipping,
  onComplete,
}: {
  short: boolean;
  skipping: boolean;
  onComplete: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    const node = root.current;
    ignition.active = true;
    ignition.forming = short ? 0 : 1;
    ignition.eyes = short ? 0 : 1;
    const context = gsap.context(() => {
      timeline.current = ignitionTimeline(node, short, onComplete);
      timeline.current.play();
    }, node);
    return () => {
      context.revert();
      timeline.current = null;
      clearIgnition();
    };
  }, [short, onComplete]);
  useLayoutEffect(() => {
    if (!skipping || !root.current) return;
    timeline.current?.pause();
    const fade = gsap.to(root.current, {
      opacity: 0,
      duration: 0.3,
      onComplete,
    });
    return () => {
      fade.kill();
    };
  }, [skipping, onComplete]);

  return (
    <div className="ignition" ref={root} aria-hidden="true">
      <div className="ignition-beam" />
      <div className="ignition-heart">@</div>
      <div className="ignition-flash" />
      <div className="ignition-name">
        {site.name
          .toUpperCase()
          .split(" ")
          .map((word) => (
            <span key={word}>
              {[...word].map((character, i) => (
                <b key={i} className="ignition-letter">
                  {character}
                </b>
              ))}
            </span>
          ))}
      </div>
      <div className="ignition-tag">I build things that feel alive</div>
      <div className="ignition-link">
        01 / IDENT <span>● CONNECTED</span>
      </div>
    </div>
  );
}
