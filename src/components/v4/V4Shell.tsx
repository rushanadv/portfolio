"use client";

import { useEffect, useLayoutEffect } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { scrollToElement, startSmoothScroll } from "@/lib/lenis";
import { bindAnchorLinks, observeReveals } from "@/lib/v4/page";
import { bindSoundVisibility, playBlip } from "@/lib/v4/sound";
import { useV4, v4Signal, v4Sections, type V4Section } from "@/lib/v4/store";
import { Preloader } from "./Preloader";
import { SectionCounter } from "./SectionCounter";
import { Stage } from "./Stage";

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
          // Hero headline rows drift apart horizontally (±4vw) as the hero scrolls out.
          const heroRows = document.querySelectorAll<HTMLElement>(
            ".v4-hero-title .v4-hero-row",
          );
          if (heroRows.length >= 2) {
            gsap.to(heroRows[0], {
              x: "-4vw",
              ease: "none",
              scrollTrigger: {
                trigger: "#hero",
                start: "top top",
                end: "bottom top",
                scrub: true,
              },
            });
            gsap.to(heroRows[1], {
              x: "4vw",
              ease: "none",
              scrollTrigger: {
                trigger: "#hero",
                start: "top top",
                end: "bottom top",
                scrub: true,
              },
            });
          }

          // About statement words brighten word-by-word from --faint to --bone.
          const aboutWords = document.querySelectorAll<HTMLElement>(
            ".v4-statement .v4-word",
          );
          if (aboutWords.length) {
            gsap.fromTo(
              aboutWords,
              { color: "rgba(236, 233, 226, 0.34)" },
              {
                color: "rgba(236, 233, 226, 1)",
                stagger: 0.08,
                ease: "none",
                scrollTrigger: {
                  trigger: "#about",
                  start: "top 75%",
                  end: "center 38%",
                  scrub: true,
                },
              },
            );
          }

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

    let lastY = window.scrollY;
    const tick = () => {
      const y = window.scrollY;
      v4Signal.velocity += (y - lastY - v4Signal.velocity) * 0.2;
      lastY = y;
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
      playBlip();
    });
    root.setAttribute("data-v4-section", useV4.getState().section);
    const unbindSound = bindSoundVisibility();

    return () => {
      scrubCtx?.revert();
      triggers.forEach((trigger) => trigger.kill());
      page.kill();
      gsap.ticker.remove(tick);
      stopReveals();
      unbindAnchors();
      unsubscribe();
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
    </>
  );
}
