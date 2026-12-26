"use client";

import { gsap } from "gsap";
import Lenis from "lenis";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import type { ContributionDay } from "@/lib/contributionData";
import { sceneIndex, scenes } from "@/content/scenes";
import {
  cover,
  enter,
  measureStage,
  pinScene,
  release,
  stage,
  updateStage,
  paintStage,
} from "@/lib/stage";
import { site } from "@/content/site";
import { loaded } from "@/lib/loading";
import { lockScroll } from "@/lib/lock";
import { play } from "@/lib/sound";
import { makeWire } from "@/lib/wire";
import { Puck } from "./Puck";

/** The scene a link on this site leads to. */
function sceneOf({ pathname, hash }: URL) {
  const [, page, slug] = pathname.split("/");
  if (page === "robot") return "duel";
  if (page === "work") return slug ?? site.projects[0].slug;
  if (page) return "hero";
  const id = hash.replace(/^#(work-)?/, "");
  return id === "work" ? site.projects[0].slug : id || "hero";
}

/** Takes the page somewhere, for the dial. */
let travel: (y: number, glide: boolean) => void = () => {};
export const tuneTo = (y: number, glide: boolean) => travel(y, glide);

/** The persistent layer behind every page: smooth scroll, the liquid picture and its colours. */
export function Experience({
  start,
  counts,
}: {
  start: string;
  counts: number[];
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const router = useRouter();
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
      virtualScroll: (data) => {
        if (document.querySelector("dialog[open]")) return false;
        if (data.event.type !== "wheel") return true;
        if (!lock.wheel(data.deltaY, data.event as WheelEvent)) return false;
        if (lock.slow()) data.deltaY *= 0.7;
        return true;
      },
    });
    const lock = lockScroll(scroll);
    travel = (y, glide) =>
      scroll.scrollTo(
        y,
        glide
          ? { duration: 1.1, force: true }
          : { immediate: true, force: true },
      );
    lenis.current = scroll;
    if (root.classList.contains("loading")) {
      stage.formTarget = 0.12;
      scroll.stop();
    }
    let field: Awaited<ReturnType<typeof startLiquid>> | undefined;
    type Start = typeof import("@/lib/liquid").startLiquid;
    let startLiquid: Start;
    let stopped = false;

    const plug = document.querySelector<HTMLElement>(".plug")!;
    const wire = makeWire(
      plug.querySelector("canvas")!,
      plug.querySelector("button")!,
      plug.querySelector("p")!,
    );
    const tick = (time: number, delta: number) => {
      if (scroll.isStopped && !root.classList.contains("loading"))
        scroll.start();
      scroll.raf(time * 1000);
      lock.frame();
      if (field) field.frame(time, delta);
      else {
        updateStage(Math.min(delta / 1000, 0.06), performance.now());
        paintStage();
      }
      wire.frame(time, delta, field);
    };
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(tick);
    const observer = new ResizeObserver(measureStage);
    observer.observe(document.body);

    const pin = document.querySelector<HTMLElement>("[data-pin]")?.dataset.pin;
    void import("@/lib/liquid")
      .then((module) => {
        startLiquid = module.startLiquid;
        loaded("engine");
        return startLiquid(canvas.current!, days, sceneIndex(pin ?? "hero"));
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

    // Every link inside the site turns the page with the same smear.
    let late = 0;
    const turn = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a");
      if (
        !link?.href ||
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        link.target ||
        link.className === "skip"
      )
        return;
      const url = new URL(link.href);
      if (url.origin !== location.origin) return;
      const id = sceneOf(url);
      if (!scenes.some((scene) => scene.id === id)) return;
      const here = url.pathname === location.pathname;
      if (here && url.pathname !== "/") return;
      const place = here
        ? document.getElementById(url.hash.slice(1) || "top")
        : null;
      if (here && !place) return;
      const to = url.pathname + url.hash;
      const covered = cover(id, () => {
        if (!place) {
          router.push(to);
          // If the next page never comes, give this one back.
          late = window.setTimeout(release, 8000);
          return;
        }
        history.pushState(null, "", to);
        scroll.scrollTo(place, { immediate: true, force: true });
        place.tabIndex = -1;
        place.focus({ preventScroll: true });
        measureStage();
        pinScene(null);
        release();
      });
      if (!covered) return;
      event.preventDefault();
      event.stopPropagation();
      if (!place) router.prefetch(to);
    };
    window.addEventListener("click", turn, true);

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
      clearTimeout(late);
      window.removeEventListener("click", turn, true);
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("focusin", focus);
      gsap.ticker.remove(tick);
      observer.disconnect();
      lock.stop();
      wire.stop();
      scroll.destroy();
      lenis.current = null;
      field?.stop();
      root.classList.remove("field-on");
    };
  }, [days, router]);

  useEffect(() => {
    // Without motion the scroll markers are gone, so links lead to the projects themselves.
    if (!document.documentElement.classList.contains("exp"))
      for (const step of document.querySelectorAll<HTMLElement>(
        ".work-steps > [id]",
      )) {
        const { id } = step;
        step.removeAttribute("id");
        document.querySelector(`.act[data-act="${step.dataset.scene}"]`)!.id =
          id;
        if (location.hash === `#${id}`)
          document.getElementById(id)!.scrollIntoView();
      }
    lenis.current?.resize();
    release();
    measureStage();
    const page = document.querySelector<HTMLElement>("[data-pin]");
    pinScene(page?.dataset.pin ?? null, {
      instant: first.current,
      soft: false,
    });
    first.current = false;
  }, [pathname]);

  return (
    <>
      <canvas ref={canvas} className="field" aria-hidden="true" />
      <Puck />
    </>
  );
}
