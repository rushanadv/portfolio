"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { playSound } from "@/lib/audio";
import { gsap } from "@/lib/gsap";

const controlSelector = "a[href], button:not(:disabled)";
const glyphs = "0123456789<>/[]#+%$&";
const channelEvent = "signal-channel-switch";

export function switchChannel() {
  playSound("channel-switch");
  window.dispatchEvent(new Event(channelEvent));
}

function controlAt(target: EventTarget | null) {
  return target instanceof Element
    ? target.closest<HTMLElement>(controlSelector)
    : null;
}

export function InterfacePolish() {
  const effectLayer = useRef<HTMLDivElement>(null);
  const channel = useRef<HTMLDivElement>(null);
  const path = usePathname();

  useEffect(() => {
    const screen = channel.current;
    if (!screen) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let burst: gsap.core.Tween | undefined;
    let lastWipe = -Infinity;
    function wipe() {
      if (
        motion.matches ||
        document.documentElement.hasAttribute("data-no-flash")
      )
        return;
      const now = performance.now();
      if (now - lastWipe < 500) return;
      lastWipe = now;
      burst?.kill();
      burst = gsap.fromTo(
        screen,
        { opacity: 0.69, scaleY: 0.7 },
        {
          opacity: 0,
          scaleY: 1.25,
          duration: 0.46,
          ease: "expo.out",
          clearProps: "transform",
        },
      );
    }
    window.addEventListener(channelEvent, wipe);
    return () => {
      burst?.kill();
      screen.style.opacity = "0";
      window.removeEventListener(channelEvent, wipe);
    };
  }, []);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = matchMedia("(hover: hover) and (pointer: fine)");
    const layer = effectLayer.current;
    if (!layer) return;
    let magnetic: HTMLElement | null = null;
    let animation: gsap.core.Tween | undefined;
    const labels = new Map<Text, HTMLSpanElement>();

    function clearLabels() {
      animation?.kill();
      layer!.replaceChildren();
      labels.clear();
    }
    function resetMagnet() {
      if (magnetic) {
        gsap.to(magnetic, {
          translate: "0px 0px",
          clearProps: "translate",
          duration: 0.35,
          ease: "expo.out",
          overwrite: "auto",
        });
      }
      magnetic = null;
    }
    function over(event: PointerEvent) {
      const control = controlAt(event.target);
      if (
        !control ||
        control === controlAt(event.relatedTarget) ||
        event.pointerType === "touch"
      )
        return;
      playSound("ui-hover");
      if (
        motion.matches ||
        !pointer.matches ||
        control.hasAttribute("data-no-hover-scramble")
      )
        return;
      clearLabels();
      const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node as Text;
        const parent = text.parentElement;
        const original = text.data.trim();
        if (
          !parent ||
          !original ||
          !/[\p{L}\p{N}]/u.test(original) ||
          parent.closest(".sr-only,[aria-hidden=true]")
        )
          continue;
        const range = document.createRange();
        const start = text.data.indexOf(original);
        range.setStart(text, start);
        range.setEnd(text, start + original.length);
        if (range.getClientRects().length !== 1) continue;
        const rect = range.getBoundingClientRect();
        const font = getComputedStyle(parent);
        const ghost = document.createElement("span");
        Object.assign(ghost.style, {
          left: `${rect.left}px`,
          top: `${rect.top}px`,
          width: `${rect.width}px`,
          height: `${rect.height}px`,
          lineHeight: `${rect.height}px`,
          fontFamily: font.fontFamily,
          fontSize: font.fontSize,
          fontWeight: font.fontWeight,
          letterSpacing: font.letterSpacing,
          color: font.color,
        });
        ghost.textContent = original;
        labels.set(text, ghost);
        layer!.appendChild(ghost);
      }
      if (!labels.size) return;
      const state = { reveal: 0 };
      const paint = () => {
        for (const [text, ghost] of labels) {
          const letters = Array.from(text.data.trim());
          const clear = Math.floor(state.reveal * letters.length);
          ghost.textContent = letters
            .map((letter, i) =>
              i < clear || !/[\p{L}\p{N}]/u.test(letter)
                ? letter
                : glyphs[Math.floor(Math.random() * glyphs.length)],
            )
            .join("");
        }
      };
      paint();
      animation = gsap.to(state, {
        reveal: 1,
        duration: 0.32,
        ease: "power2.inOut",
        onUpdate: paint,
        onComplete: clearLabels,
      });
    }
    function move(event: PointerEvent) {
      if (motion.matches || !pointer.matches || event.pointerType === "touch")
        return;
      const control = controlAt(event.target);
      const magnet = control?.matches(
        "button, .read-link, .work-case, [href^='mailto:']",
      )
        ? control
        : null;
      if (magnetic !== magnet) {
        resetMagnet();
        magnetic = magnet;
      }
      if (!magnetic) return;
      const rect = magnetic.getBoundingClientRect();
      const x = gsap.utils.clamp(
        -7,
        7,
        (event.clientX - rect.left - rect.width / 2) * 0.15,
      );
      const y = gsap.utils.clamp(
        -5,
        5,
        (event.clientY - rect.top - rect.height / 2) * 0.15,
      );
      gsap.to(magnetic, {
        translate: `${x}px ${y}px`,
        duration: 0.3,
        ease: "expo.out",
        overwrite: "auto",
      });
    }
    function leave(event: PointerEvent) {
      if (controlAt(event.target) === controlAt(event.relatedTarget)) return;
      clearLabels();
      resetMagnet();
    }
    function click(event: MouseEvent) {
      if (controlAt(event.target)) playSound("ui-click");
    }
    const titles = gsap.context((context) => {
      if (motion.matches) return;
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            context.add(() =>
              gsap.fromTo(
                entry.target.querySelectorAll(".title-letter"),
                { yPercent: 95, opacity: 0 },
                {
                  yPercent: 0,
                  opacity: 1,
                  stagger: 0.024,
                  duration: 0.68,
                  ease: "expo.out",
                  clearProps: "transform,opacity",
                },
              ),
            );
          }
        },
        { threshold: 0.35 },
      );
      document
        .querySelectorAll("[data-reveal-title]")
        .forEach((title) => observer.observe(title));
      return () => observer.disconnect();
    });
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", leave);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("click", click, true);
    window.addEventListener("scroll", clearLabels, { passive: true });
    return () => {
      clearLabels();
      resetMagnet();
      titles.revert();
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("click", click, true);
      window.removeEventListener("scroll", clearLabels);
    };
  }, [path]);

  return (
    <>
      <div
        aria-hidden="true"
        className="signal-hover-layer"
        ref={effectLayer}
      />
      <div aria-hidden="true" className="signal-channel-layer" ref={channel} />
    </>
  );
}
