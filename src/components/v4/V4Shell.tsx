"use client";

import { useEffect } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { scrollToElement, startSmoothScroll } from "@/lib/lenis";
import { bindSoundVisibility, playBlip } from "@/lib/v4/sound";
import { useV4, v4Signal, v4Sections, type V4Section } from "@/lib/v4/store";
import { Preloader } from "./Preloader";
import { Header } from "./Header";
import { Cursor } from "./Cursor";
import { SectionCounter } from "./SectionCounter";
import { Stage } from "./Stage";

export function V4Shell() {
  const intro = useV4((state) => state.intro);

  // Mark the page as scripted so reveal states apply; lock scrolling until entry.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-v4-js", "");
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    return () => {
      root.removeAttribute("data-v4-js");
      root.removeAttribute("data-v4-live");
      root.removeAttribute("data-v4-section");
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
    let lastY = window.scrollY;
    const tick = () => {
      const y = window.scrollY;
      v4Signal.velocity += (y - lastY - v4Signal.velocity) * 0.2;
      lastY = y;
    };
    gsap.ticker.add(tick);

    // Reveal blocks once as they enter the screen.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-shown", "");
            observer.unobserve(entry.target);
          }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    document
      .querySelectorAll("[data-reveal]")
      .forEach((element) => observer.observe(element));

    // Same-page anchors use smooth scrolling.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.(
        'a[href^="#"]',
      ) as HTMLAnchorElement | null;
      const target = link && document.querySelector<HTMLElement>(link.hash);
      if (!target) return;
      event.preventDefault();
      scrollToElement(target);
      target.focus({ preventScroll: true });
    };
    document.addEventListener("click", onClick);

    const unsubscribe = useV4.subscribe((state, previous) => {
      if (state.section === previous.section) return;
      root.setAttribute("data-v4-section", state.section);
      playBlip();
    });
    root.setAttribute("data-v4-section", useV4.getState().section);
    const unbindSound = bindSoundVisibility();

    return () => {
      triggers.forEach((trigger) => trigger.kill());
      page.kill();
      gsap.ticker.remove(tick);
      observer.disconnect();
      document.removeEventListener("click", onClick);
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
      <Header />
      <SectionCounter />
      <Cursor />
    </>
  );
}
