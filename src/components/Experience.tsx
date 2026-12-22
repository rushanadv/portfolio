"use client";

import { gsap } from "gsap";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import type { ContributionDay } from "@/lib/contributionData";
import { sceneIndex } from "@/content/scenes";
import {
  enter,
  measureStage,
  pinScene,
  stage,
  updateStage,
  paintStage,
} from "@/lib/stage";
import { loaded } from "@/lib/loading";
import { play } from "@/lib/sound";

/** The persistent layer behind every page: smooth scroll, the character field and its colours. */
export function Experience({
  start,
  counts,
}: {
  start: string;
  counts: number[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const first = useRef(true);
  const lenis = useRef<Lenis>(null);
  const days = useMemo<ContributionDay[]>(
    () =>
      counts.map((count, i) => ({
        date: new Date(Date.parse(start) + i * 86_400_000)
          .toISOString()
          .slice(0, 10),
        count,
        level: 0,
      })),
    [start, counts],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("exp")) {
      enter();
      return;
    }
    const scroll = new Lenis({
      autoRaf: false,
      lerp: 0.11,
      anchors: true,
      // The page holds still behind an open picture.
      virtualScroll: () => !document.querySelector("dialog[open]"),
    });
    lenis.current = scroll;
    if (root.classList.contains("loading")) {
      stage.formTarget = 0.12;
      scroll.stop();
    }
    let field: Awaited<ReturnType<typeof startField>> | undefined;
    type Start = typeof import("@/lib/field").startField;
    let startField: Start;
    let stopped = false;

    const tick = (time: number, delta: number) => {
      if (scroll.isStopped && !root.classList.contains("loading"))
        scroll.start();
      scroll.raf(time * 1000);
      if (field) field.frame(time, delta);
      else {
        updateStage(Math.min(delta / 1000, 0.06), performance.now());
        paintStage();
      }
    };
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(tick);
    const observer = new ResizeObserver(measureStage);
    observer.observe(document.body);

    const pin = document.querySelector<HTMLElement>("[data-pin]")?.dataset.pin;
    void import("@/lib/field")
      .then((module) => {
        startField = module.startField;
        loaded("engine");
        return startField(canvas.current!, days, sceneIndex(pin ?? "hero"));
      })
      .then((started) => {
        if (stopped) return started.stop();
        field = started;
        loaded("face");
        root.classList.add("field-on");
      })
      .catch(() => {
        // No WebGL: the page keeps its colours and shows still pictures instead.
        root.classList.add("no-field");
        loaded("engine");
        loaded("face");
      });

    const hover = (event: PointerEvent) => {
      const link = (event.target as Element).closest?.("a, button");
      if (
        event.pointerType === "mouse" &&
        link &&
        !link.contains(event.relatedTarget as Node)
      )
        void play("tick", 0.16);
    };
    document.addEventListener("pointerover", hover);

    // Tabbing to a project that is off stage brings it on stage.
    const focus = (event: FocusEvent) => {
      const act = (event.target as Element).closest<HTMLElement>(
        "[data-act]:not(.tick)",
      );
      if (!act || act.hasAttribute("data-on")) return;
      const step = document.querySelector<HTMLElement>(
        `[data-scene="${act.dataset.act}"]`,
      );
      // After the browser's own scroll to the focused element.
      if (step)
        requestAnimationFrame(() =>
          scroll.scrollTo(step, { immediate: true, force: true }),
        );
    };
    document.addEventListener("focusin", focus);

    return () => {
      stopped = true;
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("focusin", focus);
      gsap.ticker.remove(tick);
      observer.disconnect();
      scroll.destroy();
      lenis.current = null;
      field?.stop();
      root.classList.remove("field-on");
    };
  }, [days]);

  useEffect(() => {
    lenis.current?.resize();
    measureStage();
    const page = document.querySelector<HTMLElement>("[data-pin]");
    pinScene(page?.dataset.pin ?? null, first.current);
    first.current = false;
  }, [pathname]);

  return <canvas ref={canvas} className="field" aria-hidden="true" />;
}
