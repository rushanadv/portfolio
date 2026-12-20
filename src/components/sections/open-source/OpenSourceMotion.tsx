"use client";

import { useEffect, useRef } from "react";
import { gsap, registerScrollTrigger, ScrollTrigger } from "@/lib/gsap";
import { useSiteStore } from "@/store/useSiteStore";

const glyphs = "#%01░▓/+=";
const format = new Intl.NumberFormat("en-GB");

export function OpenSourceMotion() {
  const marker = useRef<HTMLSpanElement>(null);
  const noFlash = useSiteStore((state) => state.noFlash);
  const live = useSiteStore((state) => state.introState === "live");

  useEffect(() => {
    const root = marker.current?.closest<HTMLElement>("[data-source-graph]");
    const rail = root?.querySelector<HTMLElement>("[data-log-rail]");
    const pulse = root?.querySelector<HTMLElement>("[data-log-pulse]");
    const cursor = root?.querySelector<HTMLElement>("[data-log-cursor]");
    if (!live || noFlash || !root || !rail || !pulse || !cursor) return;

    registerScrollTrigger();
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const triggers: ScrollTrigger[] = [];
      const playOnce: gsap.core.Timeline[] = [];
      const resets: (() => void)[] = [];
      gsap.fromTo(
        rail,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: root,
            start: "top 78%",
            end: "bottom 74%",
            scrub: true,
          },
        },
      );

      for (const entry of root.querySelectorAll<HTMLElement>(
        "[data-log-entry]",
      )) {
        const hash = entry.querySelector<HTMLElement>("[data-log-hash]");
        const node = entry.querySelector<HTMLElement>("[data-log-node]");
        const stamp = entry.querySelector<HTMLElement>("[data-log-stamp]");
        const cells = entry.querySelectorAll("[data-log-cell]");
        const numbers = entry.querySelectorAll<HTMLElement>("[data-log-count]");
        const hashText = hash?.textContent ?? "";
        const counters = [...numbers].map((element) => ({
          element,
          value: Number(element.dataset.logCount),
          original: element.textContent,
        }));
        const timeline = gsap.timeline({ paused: true });
        playOnce.push(timeline);
        if (node) {
          timeline.fromTo(
            node,
            { scale: 1.8, opacity: 1 },
            {
              scale: 1,
              opacity: 0,
              duration: 0.27,
              ease: "power3.out",
              immediateRender: false,
            },
            0,
          );
        }
        if (hash) {
          const position = { value: 0 };
          timeline.to(
            position,
            {
              value: hashText.length,
              duration: 0.44,
              ease: "power2.out",
              onUpdate() {
                const index = Math.floor(position.value);
                let text = hashText.slice(0, index);
                for (let i = index; i < hashText.length; i++) {
                  text += glyphs[(i * 3 + index) % glyphs.length];
                }
                hash.textContent = text;
              },
            },
            0,
          );
        }
        if (cells.length) {
          timeline.fromTo(
            cells,
            { scaleY: 0.18, opacity: 0.24 },
            {
              scaleY: 1,
              opacity: 1,
              duration: 0.24,
              stagger: 0.02,
              ease: "power3.out",
              immediateRender: false,
            },
            0.12,
          );
        }
        const count = { value: 0 };
        timeline.to(
          count,
          {
            value: 1,
            duration: 0.65,
            ease: "power2.out",
            onUpdate() {
              for (const { element, value } of counters) {
                element.textContent = format.format(
                  Math.round(value * count.value),
                );
              }
            },
          },
          0.12,
        );
        if (stamp) {
          timeline.fromTo(
            stamp,
            { rotation: -10, scale: 1.18, opacity: 0.52 },
            {
              rotation: -3,
              scale: 1,
              opacity: 1,
              duration: 0.3,
              ease: "back.out(1.5)",
              immediateRender: false,
            },
            0.55,
          );
        }
        const play = () => {
          if (!document.hidden && !timeline.progress()) timeline.play();
        };
        const finish = () => {
          if (timeline.isActive()) timeline.progress(1).pause();
        };
        triggers.push(
          ScrollTrigger.create({
            trigger: entry,
            start: "top 78%",
            end: "bottom top",
            onEnter: play,
            onEnterBack: play,
            onLeave: finish,
            onLeaveBack: finish,
          }),
        );
        resets.push(() => {
          if (hash) hash.textContent = hashText;
          for (const { element, original } of counters)
            element.textContent = original;
        });
      }

      const blink = gsap.to(cursor, {
        opacity: 0.25,
        repeat: -1,
        yoyo: true,
        duration: 0.55,
        paused: true,
        ease: "steps(1)",
      });
      const cursorTrigger = ScrollTrigger.create({
        trigger: cursor,
        start: "top bottom",
        end: "bottom top",
        onToggle: ({ isActive }) =>
          isActive && !document.hidden ? blink.play() : blink.pause(),
      });
      triggers.push(cursorTrigger);

      let pulseTween: gsap.core.Tween | undefined;
      const sendPulse = (event: PointerEvent | FocusEvent) => {
        if (!(event.target instanceof Element)) return;
        const link = event.target.closest("a");
        if (
          !link ||
          (event.relatedTarget instanceof Node &&
            link.contains(event.relatedTarget))
        )
          return;
        if ("pointerType" in event && event.pointerType !== "mouse") return;
        const line = rail.getBoundingClientRect();
        const start = link.getBoundingClientRect().top - line.top;
        pulseTween?.kill();
        pulseTween = gsap.fromTo(
          pulse,
          { y: start, opacity: 1 },
          {
            y: Math.min(start + 100, root.offsetHeight - 15),
            opacity: 0,
            duration: 0.46,
            ease: "power2.out",
          },
        );
      };
      const stopOnHide = () => {
        if (!document.hidden) {
          if (cursorTrigger.isActive) blink.play();
          return;
        }
        blink.pause();
        pulseTween?.progress(1);
        playOnce.forEach((timeline) => {
          if (timeline.isActive()) timeline.progress(1).pause();
        });
      };
      root.addEventListener("pointerover", sendPulse);
      root.addEventListener("focusin", sendPulse);
      document.addEventListener("visibilitychange", stopOnHide);
      return () => {
        triggers.forEach((trigger) => trigger.kill());
        resets.forEach((reset) => reset());
        root.removeEventListener("pointerover", sendPulse);
        root.removeEventListener("focusin", sendPulse);
        document.removeEventListener("visibilitychange", stopOnHide);
        pulseTween?.kill();
        pulse.style.removeProperty("transform");
        pulse.style.removeProperty("opacity");
      };
    });
    return () => media.revert();
  }, [live, noFlash]);

  return <span ref={marker} hidden />;
}
