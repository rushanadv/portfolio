"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { createDecryptPainter } from "@/lib/decryption";
import { takeProjectTransfer } from "@/lib/projectTransfer";

export function CaseChoreography({ slug }: { slug: string }) {
  const heldTransfer = useRef<HTMLImageElement | undefined>(undefined);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    const page = document.querySelector<HTMLElement>(".case-page");
    if (!page) return;
    const incoming = takeProjectTransfer(slug);
    if (incoming) heldTransfer.current = incoming;
    const transfer =
      heldTransfer.current?.dataset.slug === slug
        ? heldTransfer.current
        : undefined;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      transfer?.remove();
      return;
    }

    registerScrollTrigger();
    const context = gsap.context(() => {
      if (transfer) {
        gsap.to(transfer, {
          opacity: 0,
          duration: 0.58,
          ease: "power2.inOut",
          onComplete: () => transfer.remove(),
        });
      } else {
        gsap.from(".case-cover-image", {
          filter: "grayscale(1)",
          opacity: 0.62,
          duration: 0.65,
          ease: "power2.out",
        });
      }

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
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current || transfer !== heldTransfer.current)
          transfer?.remove();
      });
    };
  }, [slug]);

  return null;
}
