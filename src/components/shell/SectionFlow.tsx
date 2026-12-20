"use client";

import { useEffect, useRef } from "react";
import { gsap, registerScrollTrigger } from "@/lib/gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { sectionIds, useSiteStore, type Section } from "@/store/useSiteStore";
import { SectionLink } from "../ui/SectionLink";

const labels: Partial<Record<Section, string>> = {
  about: "ABOUT",
  work: "WORK",
  "signal-log": "TERRAIN",
  "open-source": "OPEN SOURCE",
  robotics: "ROBOTICS",
  stack: "STACK",
  experience: "EXPERIENCE",
  contact: "CONTACT",
};
const rail = sectionIds.filter((id) => id !== "hero");
// Subtle hue shift of the glyph field per section.
const hues: Record<Section, number> = {
  hero: 0,
  about: 0,
  work: 22,
  "signal-log": 0,
  "open-source": 8,
  robotics: -9,
  stack: -18,
  experience: -18,
  contact: 12,
};
type Variant = "scan" | "glitch" | "roll";
const boundaries: [string, Variant][] = [
  ["work", "scan"],
  ["open-source", "scan"],
  ["robotics", "roll"],
  ["stack", "glitch"],
  ["contact", "roll"],
];

function play(overlay: HTMLElement, variant: Variant) {
  overlay.dataset.variant = variant;
  overlay.getAnimations().forEach((a) => a.cancel());
  const frames: Record<Variant, Keyframe[]> = {
    scan: [
      { transform: "translateY(-10vh)", opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: "translateY(110vh)", opacity: 0 },
    ],
    glitch: [
      { transform: "translateX(-100%)", opacity: 0.55 },
      { transform: "translateX(0)", opacity: 0.4, offset: 0.5 },
      { transform: "translateX(100%)", opacity: 0 },
    ],
    roll: [
      { transform: "translateY(-100%)", opacity: 0.5 },
      { transform: "translateY(0)", opacity: 0.35, offset: 0.55 },
      { transform: "translateY(100%)", opacity: 0 },
    ],
  };
  overlay.animate(frames[variant], {
    duration: variant === "scan" ? 650 : 520,
    easing: "cubic-bezier(0.4, 0, 0.2, 1)",
  });
}

/** Section-to-section transitions, a hue shift per section and the right-edge progress rail. */
export function SectionFlow({ hasTerrain }: { hasTerrain: boolean }) {
  const overlay = useRef<HTMLDivElement>(null);
  const current = useSiteStore((state) => state.activeSection);
  const live = useSiteStore((state) => state.introState === "live");

  useEffect(() => {
    if (!live) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    registerScrollTrigger();
    const triggers: ScrollTrigger[] = [];
    if (!calm && overlay.current) {
      const node = overlay.current;
      for (const [id, variant] of boundaries) {
        const target = document.getElementById(id);
        if (!target) continue;
        triggers.push(
          ScrollTrigger.create({
            trigger: target,
            start: "top 80%",
            onEnter: () => play(node, variant),
            onEnterBack: () => play(node, variant),
          }),
        );
      }
    }
    return () => triggers.forEach((trigger) => trigger.kill());
  }, [live]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--section-hue",
      `${hues[current]}deg`,
    );
  }, [current]);

  // Decrypt the active label once as it becomes current.
  const labelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = labelRef.current;
    const text = labels[current];
    if (
      !node ||
      !text ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const state = { n: 0 };
    const tween = gsap.to(state, {
      n: text.length,
      duration: 0.35,
      onUpdate() {
        const i = Math.floor(state.n);
        node.textContent = text.slice(0, i) + "░".repeat(text.length - i);
      },
      onComplete() {
        node.textContent = text;
      },
    });
    return () => {
      tween.kill();
      node.textContent = text;
    };
  }, [current]);

  if (!live) return null;
  return (
    <>
      <div className="flow-overlay" ref={overlay} aria-hidden="true" />
      <nav className="flow-rail" aria-label="Section progress">
        {rail
          .filter((section) => section !== "signal-log" || hasTerrain)
          .map((section, index) => (
            <SectionLink
              key={section}
              section={section}
              aria-current={current === section ? "location" : undefined}
            >
              <b>{String(index + 1).padStart(2, "0")}</b>
              <span ref={current === section ? labelRef : undefined}>
                {labels[section]}
              </span>
            </SectionLink>
          ))}
      </nav>
    </>
  );
}
