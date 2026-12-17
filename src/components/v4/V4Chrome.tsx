"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { ScrollTrigger, registerScrollTrigger } from "@/lib/gsap";
import { startSmoothScroll } from "@/lib/lenis";
import { bindAnchorLinks, isV4Path, observeReveals } from "@/lib/v4/page";
import {
  bindParticleSound,
  bindSoundVisibility,
  playClick,
} from "@/lib/v4/sound";
import {
  chapterRoutes,
  sectionForPath,
  useV4,
  v4Sections,
  v4Signal,
} from "@/lib/v4/store";
import { Cursor } from "./Cursor";
import { Header } from "./Header";
import { navigateWithTransition, PageTransition } from "./PageTransition";
import { PageScroll } from "./PageScroll";
import { Preloader } from "./Preloader";
import { SectionCounter } from "./SectionCounter";
import { Stage } from "./Stage";
import { TransitionLink } from "./TransitionLink";
import { ConsoleSignature } from "./character/ConsoleSignature";
import { EyeFavicon } from "./character/EyeFavicon";
import { HoverScramble } from "./character/HoverScramble";
import { Screensaver } from "./character/Screensaver";
import { TypeAnywhere } from "./character/TypeAnywhere";
import "@/styles/v4/v4.css";
import "@/styles/v4/page-scroll.css";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function V4Chrome() {
  const path = usePathname() || "/";
  const active = isV4Path(path);
  const live = useV4((state) => state.intro === "live");
  const section = sectionForPath(path);
  const onContact = section === "contact";

  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    if (!active) {
      root.removeAttribute("data-v4-js");
      root.removeAttribute("data-v4-live");
      root.removeAttribute("data-v4-section");
      return;
    }
    root.setAttribute("data-v4-js", "");
    root.setAttribute("data-v4-section", section);
    if (live) root.setAttribute("data-v4-live", "");
    else root.removeAttribute("data-v4-live");
    useV4.getState().setSection(section);
  }, [active, live, section]);

  useEffect(() => {
    if (!active) return;
    registerScrollTrigger();

    const stopScroll = startSmoothScroll();
    const unbindParticles = bindParticleSound();
    const unbindSound = bindSoundVisibility();
    const onClick = (event: MouseEvent) => {
      const target = (event.target as Element | null)?.closest?.(
        "button, .v4-pill, .v4-chip, .v4-send, .v4-talk-tab",
      );
      if (target) playClick();
    };
    document.addEventListener("click", onClick);

    let lastY = window.scrollY;
    let lastT = performance.now();
    const updateScrollSignal = () => {
      const y = window.scrollY;
      const now = performance.now();
      const dt = Math.max(1, now - lastT);
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      v4Signal.progress = y / max;
      v4Signal.velocity = ((y - lastY) / dt) * 16;
      lastY = y;
      lastT = now;
    };
    window.addEventListener("scroll", updateScrollSignal, { passive: true });

    const onMove = (event: MouseEvent) => {
      v4Signal.pointer.x =
        (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      v4Signal.pointer.y =
        -(event.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      v4Signal.pointer.active = true;
    };
    const onLeave = () => {
      v4Signal.pointer.active = false;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        event.repeat
      ) {
        return;
      }
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const clean =
        (window.location.pathname || "/").replace(/\/+$/, "") || "/";
      // Projects strip uses left/right arrows to step panels.
      if (clean === "/projects") return;
      if (document.querySelector('dialog[open], [aria-modal="true"]')) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="listbox"], [role="slider"], [role="radiogroup"]',
        )
      ) {
        return;
      }
      const curSection = sectionForPath(clean);
      const idx = v4Sections.indexOf(curSection);
      if (idx < 0) return;
      const nextIdx =
        event.key === "ArrowRight"
          ? (idx + 1) % v4Sections.length
          : (idx - 1 + v4Sections.length) % v4Sections.length;
      event.preventDefault();
      navigateWithTransition(chapterRoutes[v4Sections[nextIdx]]);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("scroll", updateScrollSignal);
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("click", onClick);
      stopScroll();
      unbindParticles();
      unbindSound();
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    window.scrollTo(0, 0);
    const stopReveals = observeReveals();
    const unbindAnchors = bindAnchorLinks();
    const raf = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(raf);
      stopReveals();
      unbindAnchors();
    };
  }, [active, path]);

  if (!active) return null;

  return (
    <div className="v4 v4-chrome">
      <Stage />
      <Header />
      <SectionCounter />
      {!onContact && (
        <TransitionLink
          href="/contact"
          className="v4-talk-tab"
          data-cursor="Talk"
          aria-label="Go to Contact"
        >
          <span className="v4-live" aria-hidden="true" />
          <span>Let&apos;s talk</span>
        </TransitionLink>
      )}
      <Cursor />
      <PageTransition />
      {live && <PageScroll />}
      <Preloader />
      {live && (
        <>
          <HoverScramble />
          <EyeFavicon />
          <TypeAnywhere />
          <Screensaver />
          <ConsoleSignature />
        </>
      )}
    </div>
  );
}
