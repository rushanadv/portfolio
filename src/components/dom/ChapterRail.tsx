"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useSiteStore, sectionIds } from "@/store/useSiteStore";
import { scrollSignal } from "@/lib/lenis";
import { gsap } from "@/lib/gsap";
import { SectionLink } from "./SectionLink";

export const chapterNames = [
  "IDENT",
  "SIGNAL",
  "BROADCASTS",
  "SIGNAL LOG",
  "TOOLKIT",
  "LOG",
  "UPLINK",
] as const;

export function ChapterRail({ hasTerrain = false }: { hasTerrain?: boolean }) {
  const current = useSiteStore((state) => state.activeSection);
  const live = useSiteStore((state) => state.introState === "live");
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    let previous = -1;
    const update = () => {
      if (previous === scrollSignal.progress) return;
      previous = scrollSignal.progress;
      rail.current?.style.setProperty(
        "--transmission",
        String(scrollSignal.progress),
      );
    };
    gsap.ticker.add(update);
    return () => {
      gsap.ticker.remove(update);
    };
  }, []);
  useEffect(() => {
    const label = rail.current?.querySelector<HTMLElement>(
      "[aria-current] span",
    );
    if (
      !label ||
      !document.documentElement.hasAttribute("data-portrait-transition")
    )
      return;
    const title = label.textContent ?? "";
    const state = { cursor: 0 };
    const tween = gsap.to(state, {
      cursor: title.length,
      duration: 0.32,
      onUpdate() {
        const i = Math.floor(state.cursor);
        label.textContent = title.slice(0, i) + "░".repeat(title.length - i);
      },
    });
    return () => {
      tween.kill();
      label.textContent = title;
    };
  }, [current]);
  return (
    <nav ref={rail} className="chapter-rail" aria-label="Transmission chapters">
      <Link
        href="/"
        aria-current={!live ? "location" : undefined}
        aria-label="00 Boot"
        onNavigate={(event) => {
          event.preventDefault();
          try {
            localStorage.removeItem("signal:intro-seen");
          } catch {}
          window.location.assign("/");
        }}
      >
        <b>00</b>
        <span>BOOT</span>
      </Link>
      {sectionIds
        .filter((section) => section !== "signal-log" || hasTerrain)
        .map((section, i) => (
          <SectionLink
            key={section}
            section={section}
            aria-current={live && current === section ? "location" : undefined}
            onFollow={() => {
              if (
                !document.documentElement.hasAttribute(
                  "data-portrait-transition",
                )
              )
                return;
              const wipe = document.createElement("div");
              wipe.className = "chapter-wipe";
              wipe.textContent = "░▒▓█".repeat(40);
              wipe.setAttribute("aria-hidden", "true");
              document.body.append(wipe);
              gsap.fromTo(
                wipe,
                { xPercent: -100, opacity: 0.65 },
                {
                  xPercent: 100,
                  opacity: 0,
                  duration: 0.32,
                  ease: "power2.out",
                  onComplete: () => wipe.remove(),
                },
              );
            }}
          >
            <b>0{i + 1}</b>
            <span key={section}>
              {chapterNames[sectionIds.indexOf(section)]}
            </span>
          </SectionLink>
        ))}
    </nav>
  );
}
