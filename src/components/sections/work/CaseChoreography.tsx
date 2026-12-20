"use client";

import { useLayoutEffect } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { createDecryptPainter } from "@/lib/decryption";

export function CaseChoreography({ slug }: { slug: string }) {
  useLayoutEffect(() => {
    const page = document.querySelector<HTMLElement>(".case-page");
    if (!page || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    registerScrollTrigger();
    const context = gsap.context(() => {
      gsap.from(".case-cover-image", {
        filter: "grayscale(1)",
        opacity: 0.62,
        duration: 0.65,
        ease: "power2.out",
      });

      for (const section of page.querySelectorAll<HTMLElement>(
        ".case-section",
      )) {
        const paint = createDecryptPainter(section);
        const state = { progress: 0 };
        paint(0);
        gsap.to(state, {
          progress: 1,
          ease: "none",
          onUpdate: () => paint(state.progress),
          scrollTrigger: {
            trigger: section,
            start: "top 85%",
            end: "top 38%",
            scrub: 1,
          },
        });
      }
      ScrollTrigger.refresh();
    }, page);

    return () => {
      context.revert();
    };
  }, [slug]);

  return null;
}
