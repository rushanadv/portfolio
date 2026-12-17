"use client";

import { useEffect, useLayoutEffect } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { scrollToElement, startSmoothScroll } from "@/lib/lenis";
import { bindAnchorLinks, observeReveals } from "@/lib/v4/page";
import {
  bindParticleSound,
  bindSoundVisibility,
  playBlip,
} from "@/lib/v4/sound";
import { useV4, v4Signal, v4Sections, type V4Section } from "@/lib/v4/store";
import { Preloader } from "./Preloader";
import { SectionCounter } from "./SectionCounter";
import { Stage } from "./Stage";
import { Screensaver } from "./character/Screensaver";
import { TypeAnywhere } from "./character/TypeAnywhere";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function V4Shell() {
  const intro = useV4((state) => state.intro);

  // Mark scripted synchronously before first paint so reveals never FOUC.
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-v4-js", "");
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    return () => {
      root.removeAttribute("data-v4-js");
      root.removeAttribute("data-v4-live");
      root.removeAttribute("data-v4-section");
      history.scrollRestoration = "auto";
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (intro !== "live") {
      root.style.overflow = "hidden";
      return () => {
        root.style.overflow = "";
      };
    }
    root.setAttribute("data-v4-live", "");
    registerScrollTrigger();
    const stopScroll = startSmoothScroll();
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Section tracking: a section is current while it crosses the middle of the screen.
    const triggers = v4Sections.map((id) =>
      ScrollTrigger.create({
        trigger: `#${id}`,
        start: "top 55%",
        end: "bottom 55%",
        onToggle: (self) => {
          if (self.isActive) useV4.getState().setSection(id as V4Section);
        },
      }),
    );
    const page = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        v4Signal.progress = self.progress;
      },
    });

    // Scroll-linked motion choreography (disabled under reduced motion).
    const scrubCtx = calm
      ? null
      : gsap.context(() => {
          // Section labels slide 12px as their section passes.
          document
            .querySelectorAll<HTMLElement>(".v4-section .v4-section-label")
            .forEach((label) => {
              const section = label.closest(".v4-section");
              if (!section) return;
              gsap.fromTo(
                label,
                { x: 0 },
                {
                  x: 12,
                  ease: "none",
                  scrollTrigger: {
                    trigger: section,
                    start: "top bottom",
                    end: "bottom top",
                    scrub: true,
                  },
                },
              );
            });
        });

    const guide = root.querySelector<SVGElement>(".v4-backdrop svg");
    let guideX = 0;
    let guideY = 0;
    let lastY = window.scrollY;
    const tick = () => {
      const y = window.scrollY;
      v4Signal.velocity += (y - lastY - v4Signal.velocity) * 0.2;
      lastY = y;
      const { x, y: offsetY } = v4Signal.guide;
      if (guide && !calm && (x !== guideX || offsetY !== guideY)) {
        guide.style.transform = `translate3d(${x}px, ${offsetY}px, 0)`;
        guideX = x;
        guideY = offsetY;
      }
    };
    gsap.ticker.add(tick);

    // Reveal blocks once as they enter the screen; same-page anchors scroll smoothly.
    const stopReveals = observeReveals();
    const unbindAnchors = bindAnchorLinks();

    // Arriving from another page with a #section: jump straight there.
    const arrival = location.hash
      ? document.querySelector<HTMLElement>(location.hash)
      : null;
    if (arrival)
      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        scrollToElement(arrival, 0, true);
      });

    const unsubscribe = useV4.subscribe((state, previous) => {
      if (state.section === previous.section) return;
      root.setAttribute("data-v4-section", state.section);
      if (!root.hasAttribute("data-v4-gl")) playBlip();
    });
    root.setAttribute("data-v4-section", useV4.getState().section);
    const unbindSound = bindSoundVisibility();
    const unbindParticles = bindParticleSound();

    // Refresh once on next frame so V4Shell section bounds reflect newly attached ChapterTransition pins.
    const refreshRaf = requestAnimationFrame(() => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(refreshRaf);
      scrubCtx?.revert();
      triggers.forEach((trigger) => trigger.kill());
      page.kill();
      gsap.ticker.remove(tick);
      stopReveals();
      unbindAnchors();
      unsubscribe();
      unbindParticles();
      unbindSound();
      stopScroll();
    };
  }, [intro]);

  // Pointer, shared with the WebGL stage.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      v4Signal.pointer.x = (event.clientX / innerWidth) * 2 - 1;
      v4Signal.pointer.y = -(event.clientY / innerHeight) * 2 + 1;
      v4Signal.pointer.active = event.pointerType === "mouse";
    };
    const onLeave = () => {
      v4Signal.pointer.active = false;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <Stage />
      <Preloader />
      <SectionCounter />
      {intro === "live" && (
        <>
          <TypeAnywhere />
          <Screensaver />
        </>
      )}
    </>
  );
}
