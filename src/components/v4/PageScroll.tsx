"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { dots } from "@/lib/dots/api";
import { getSpotlightFormationId } from "@/lib/dots/siteFormations";
import { gsap } from "@/lib/gsap";
import {
  advancePull,
  edgeDirection,
  pullConfig,
  pullLockExpired,
  scrollStrip,
  releaseStripTouch,
  scrollCertificates,
  wheelPixels,
  type PullDirection,
} from "@/lib/v4/pageScroll";
import { stripTouchAxis } from "@/lib/v4/stripMotion";
import { showcaseProjects } from "@/lib/v4/projectMedia";
import {
  chapterRoutes,
  sectionForPath,
  sectionFormations,
  sectionTransitionIds,
  sectionLabels,
  v4Sections,
  v4Signal,
} from "@/lib/v4/store";
import { setPullSound, playPullCommit } from "@/lib/v4/sound";
import { navigateWithTransition } from "./PageTransition";

type Destination = {
  href: string;
  title: string;
  number: string;
  formation: string;
  flavour: keyof typeof sectionTransitionIds;
};

function destination(
  path: string,
  direction: PullDirection,
): Destination | undefined {
  const index = v4Sections.indexOf(sectionForPath(path));
  if (path.startsWith("/projects/")) {
    const current = showcaseProjects.findIndex(
      (project) => path === `/projects/${project.slug}`,
    );
    if (direction > 0 && current >= 0) {
      const nextIndex = (current + 1) % showcaseProjects.length;
      const project = showcaseProjects[nextIndex];
      return {
        href: `/projects/${project.slug}`,
        title: project.title,
        number: String(nextIndex + 1).padStart(2, "0"),
        formation: getSpotlightFormationId(project.slug),
        flavour: "projects",
      };
    }
    if (direction < 0) {
      return {
        href: "/projects",
        title: "Projects",
        number: "02",
        formation: "field",
        flavour: "projects",
      };
    }
    return;
  }
  const section = v4Sections[index + direction];
  if (!section) return;
  return {
    href: chapterRoutes[section],
    title: sectionLabels[section],
    number: String(index + direction + 1).padStart(2, "0"),
    formation: sectionFormations[section],
    flavour: section,
  };
}

function keyDirection(event: KeyboardEvent): PullDirection | undefined {
  if (event.key === "ArrowDown" || event.key === "PageDown") return 1;
  if (event.key === "ArrowUp" || event.key === "PageUp") return -1;
  if (event.key === " ") return event.shiftKey ? -1 : 1;
}

const editable =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="slider"], [role="listbox"], [role="radiogroup"], [data-page-scroll-ignore]';

export function PageScroll() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const flavour = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLSpanElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const routeChanged = useRef<(path: string) => void>(() => {});
  const initialPath = useRef(pathname);
  const next = destination(pathname, 1);

  useLayoutEffect(() => routeChanged.current(pathname), [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let path = initialPath.current;
    let main: HTMLElement | null = null;
    let target: Destination | undefined;
    let arriving: HTMLElement | null = null;
    let direction: PullDirection = 1;
    const progress = { value: 0 };
    let tween: gsap.core.Tween | undefined;
    let releaseTimer = 0;
    let lastInput = 0;
    let lock: { href: string; settledAt: number } | undefined;
    let returning = false;
    let touch:
      | {
          id: number;
          x: number;
          y: number;
          startX: number;
          startY: number;
          lastTime: number;
          velocity: number;
          axis?: "x" | "y";
          captured: boolean;
          stripOwned: boolean;
          committed?: boolean;
        }
      | undefined;

    const clear = () => {
      window.clearTimeout(releaseTimer);
      tween?.kill();
      main?.removeAttribute("data-page-pulled");
      main?.style.removeProperty("--pull-lift");
      main?.style.removeProperty("--pull-progress");
      hint.current?.removeAttribute("data-pulling");
      hint.current?.style.removeProperty("--pull-progress");
      arriving?.removeAttribute("data-page-pull-arrival");
      arriving = null;
      flavour.current?.removeAttribute("data-flavour");
      v4Signal.pull.id = 0;
      v4Signal.pull.progress = 0;
      dots.previewMorph(null);
      setPullSound(0);
      main = null;
      target = undefined;
      progress.value = 0;
      returning = false;
    };

    const paintFlavour = (incoming: Destination, phase: number) => {
      if (reduce.matches) return;
      v4Signal.pull.id = sectionTransitionIds[incoming.flavour];
      v4Signal.pull.progress = phase;
      const overlay = flavour.current;
      if (!overlay) return;
      if (overlay.dataset.flavour !== incoming.flavour)
        overlay.dataset.flavour = incoming.flavour;
      overlay.style.setProperty("--scene-pull", phase.toFixed(3));
      overlay.style.setProperty(
        "--scene-strength",
        Math.sin(Math.PI * phase).toFixed(3),
      );
      dots.previewMorph(incoming.formation, phase);
    };

    const paint = () => {
      if (reduce.matches) return;
      const p = progress.value;
      const value = p.toFixed(3);
      main?.setAttribute(
        "data-page-pulled",
        target ? (direction > 0 ? "next" : "previous") : "terminal",
      );
      main?.style.setProperty("--pull-progress", value);
      main?.style.setProperty(
        "--pull-lift",
        `${(-direction * p * 75).toFixed(1)}px`,
      );
      if (!target) return;
      hint.current?.setAttribute("data-pulling", "");
      hint.current?.style.setProperty("--pull-progress", value);
      paintFlavour(target, p * 0.54);
      if (!lock) setPullSound(p);
    };

    const release = () => {
      window.clearTimeout(releaseTimer);
      if (lock || !progress.value) return;
      if (reduce.matches) {
        clear();
        return;
      }
      returning = true;
      tween?.kill();
      tween = gsap.to(progress, {
        value: 0,
        duration: 0.42,
        ease: "power3.out",
        onUpdate: paint,
        onComplete: clear,
      });
    };

    const commit = (incoming: Destination) => {
      window.clearTimeout(releaseTimer);
      tween?.kill();
      if (touch) touch.committed = true;
      lock = { href: incoming.href, settledAt: 0 };
      playPullCommit();
      const push = () => {
        if (
          incoming.href === "/projects" &&
          (path === "/" || path === "/certificates")
        ) {
          v4Signal.strip.enterAt = path === "/" ? "first" : "last";
        }
        navigateWithTransition(
          incoming.href,
          () => {
            v4Signal.strip.enterAt = null;
            clear();
            lock = undefined;
          },
          !reduce.matches,
        );
      };
      if (reduce.matches) {
        push();
        return;
      }
      tween = gsap.to(progress, {
        value: 1,
        duration: 0.16,
        ease: "power2.out",
        onUpdate: paint,
        onComplete: push,
      });
    };

    routeChanged.current = (newPath) => {
      path = newPath;
      if (lock?.href !== newPath) {
        clear();
        lock = undefined;
        return;
      }
      const arrive = document.querySelector<HTMLElement>("#main");
      const focus = () => arrive?.focus({ preventScroll: true });
      const settle = () => {
        if (lock?.href === newPath) lock.settledAt = performance.now();
      };
      if (reduce.matches) {
        clear();
        focus();
        settle();
        return;
      }
      const arrivingTarget = target;
      main?.removeAttribute("data-page-pulled");
      main?.style.removeProperty("--pull-progress");
      main?.style.removeProperty("--pull-lift");
      main = null;
      hint.current?.removeAttribute("data-pulling");
      hint.current?.style.removeProperty("--pull-progress");
      arriving = arrive;
      arriving?.setAttribute("data-page-pull-arrival", "");
      tween?.kill();
      progress.value = 0.54;
      tween = gsap.to(progress, {
        value: 1,
        duration: 0.44,
        ease: "power2.out",
        onUpdate: () => {
          if (arrivingTarget) paintFlavour(arrivingTarget, progress.value);
        },
        onComplete: () => {
          arrive?.removeAttribute("data-page-pull-arrival");
          clear();
          settle();
        },
      });
      focus();
    };

    const blocked = (event: Event) =>
      !root.hasAttribute("data-v4-live") ||
      document.hidden ||
      Boolean(document.querySelector('dialog[open], [aria-modal="true"]')) ||
      Boolean(
        (event.target as Element | null)?.closest?.(
          "[data-page-scroll-ignore]",
        ),
      );

    const onEditable = (event: Event) =>
      Boolean((event.target as Element | null)?.closest?.(editable));

    const ownsLock = (now: number) => {
      if (!lock) return false;
      if (pullLockExpired(lock.settledAt, lastInput, now)) {
        lock = undefined;
        return false;
      }
      lastInput = now;
      return true;
    };

    const consume = (delta: number, key = false, fromTouch = false) => {
      if (!delta) return false;
      const now = performance.now();
      if (ownsLock(now)) return true;
      if (root.dataset.pageTx && root.dataset.pageTx !== "idle") return false;

      const sign: PullDirection = delta > 0 ? 1 : -1;
      const onStrip = path === "/projects";
      if (progress.value > 0 && !returning && direction !== sign) {
        progress.value = advancePull(
          progress.value,
          -Math.abs(delta),
          Boolean(target),
        ).value;
        if (progress.value <= 0) clear();
        else paint();
        return true;
      }
      if (onStrip) {
        const used = scrollStrip(delta, true, key, fromTouch);
        if (used || (fromTouch && touch?.stripOwned)) {
          if (fromTouch && touch) touch.stripOwned = true;
          if (progress.value) release();
          return true;
        }
      }
      const scroller = document.scrollingElement;
      if (
        !onStrip &&
        scroller &&
        !edgeDirection(
          scroller.scrollTop,
          Math.max(0, scroller.scrollHeight - scroller.clientHeight),
          sign,
        )
      )
        return false;

      if (path === "/certificates" && scrollCertificates(delta, key))
        return true;

      if (returning && direction !== sign) clear();
      direction = sign;
      lastInput = now;
      tween?.kill();
      returning = false;
      if (!progress.value) {
        target = destination(path, sign);
        if (target) {
          if (heading.current) heading.current.textContent = target.title;
          if (number.current) number.current.textContent = target.number;
          router.prefetch(target.href);
        }
        if (!reduce.matches) main = document.querySelector("#main");
      }

      const step = advancePull(
        progress.value,
        Math.abs(delta),
        Boolean(target),
      );
      progress.value = key && target ? pullConfig.threshold : step.value;
      paint();
      if (target && (step.commit || key)) commit(target);
      return true;
    };

    const onWheel = (event: WheelEvent) => {
      if (blocked(event) || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      const x = wheelPixels(event.deltaX, event.deltaMode, innerHeight);
      const y = wheelPixels(event.deltaY, event.deltaMode, innerHeight);
      if (Math.abs(x) >= Math.abs(y)) {
        if (path === "/projects" && x && scrollStrip(x, false)) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }
      const editor = (event.target as Element | null)?.closest<HTMLElement>(
        "textarea, [contenteditable]",
      );
      if (
        editor &&
        editor.scrollHeight > editor.clientHeight + pullConfig.edgePx &&
        !edgeDirection(
          editor.scrollTop,
          editor.scrollHeight - editor.clientHeight,
          y > 0 ? 1 : -1,
        )
      )
        return;

      if (consume(y)) {
        event.preventDefault();
        event.stopPropagation();
        window.clearTimeout(releaseTimer);
        if (!lock && progress.value)
          releaseTimer = window.setTimeout(release, pullConfig.releaseMs);
      }
    };

    const onKey = (event: KeyboardEvent) => {
      const sign = keyDirection(event);
      if (
        !sign ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        blocked(event) ||
        onEditable(event)
      )
        return;
      if ((event.target as Element | null)?.closest?.("button, a, summary"))
        return;
      if (event.repeat && lock) {
        event.preventDefault();
        return;
      }
      if (consume(sign * 105, true)) {
        event.preventDefault();
        if (!lock && progress.value)
          releaseTimer = window.setTimeout(release, pullConfig.releaseMs);
      }
    };

    const onStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || blocked(event) || onEditable(event)) {
        if (touch?.stripOwned) releaseStripTouch(true);
        touch = undefined;
        release();
        return;
      }
      const finger = event.touches[0];
      touch = {
        id: finger.identifier,
        x: finger.clientX,
        y: finger.clientY,
        startX: finger.clientX,
        startY: finger.clientY,
        lastTime: performance.now(),
        velocity: 0,
        captured: false,
        stripOwned: false,
      };
    };

    const onMove = (event: TouchEvent) => {
      if (!touch || event.touches.length !== 1) return;
      if (touch.committed) {
        if (event.cancelable) event.preventDefault();
        return;
      }
      const finger = event.touches[0];
      if (finger.identifier !== touch.id) return;
      const dx = touch.x - finger.clientX;
      const dy = touch.y - finger.clientY;
      const now = performance.now();
      const totalX = touch.startX - finger.clientX;
      const totalY = touch.startY - finger.clientY;
      if (!touch.axis) {
        touch.axis =
          path === "/projects"
            ? stripTouchAxis(totalX, totalY)
            : Math.max(Math.abs(totalX), Math.abs(totalY)) >= 9
              ? Math.abs(totalX) > Math.abs(totalY) * 1.15
                ? "x"
                : "y"
              : undefined;
      }
      if (!touch.axis) return;
      touch.velocity = dy / Math.max(12, now - touch.lastTime);
      touch.lastTime = now;
      const first = touch.x === touch.startX && touch.y === touch.startY;
      touch.x = finger.clientX;
      touch.y = finger.clientY;
      const used =
        touch.axis === "x"
          ? path === "/projects" &&
            scrollStrip(first ? totalX : dx, false, false, true)
          : consume(first ? totalY : dy, false, true);
      if (used && path === "/projects" && touch.axis === "x")
        touch.stripOwned = true;
      if (used) {
        touch.captured = true;
        if (event.cancelable) event.preventDefault();
      }
    };

    const onEnd = (event: TouchEvent) => {
      const final = touch;
      touch = undefined;
      if (final?.stripOwned) releaseStripTouch(event.type === "touchcancel");
      if (
        event.type === "touchend" &&
        final?.captured &&
        !final.stripOwned &&
        final.axis === "y" &&
        progress.value > 0 &&
        performance.now() - final.lastTime < 80 &&
        Math.sign(final.velocity) === direction
      ) {
        consume(
          direction * Math.min(70, Math.abs(final.velocity) * 34),
          false,
          true,
        );
      }
      release();
    };

    const onBlur = () => {
      if (touch?.stripOwned) releaseStripTouch(true);
      touch = undefined;
      release();
    };
    window.addEventListener("wheel", onWheel, {
      capture: true,
      passive: false,
    });
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("touchstart", onStart, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchmove", onMove, {
      capture: true,
      passive: false,
    });
    window.addEventListener("touchend", onEnd, true);
    window.addEventListener("touchcancel", onEnd, true);
    window.addEventListener("blur", onBlur);
    reduce.addEventListener("change", onBlur);
    return () => {
      clear();
      routeChanged.current = () => {};
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("touchstart", onStart, true);
      window.removeEventListener("touchmove", onMove, true);
      window.removeEventListener("touchend", onEnd, true);
      window.removeEventListener("touchcancel", onEnd, true);
      window.removeEventListener("blur", onBlur);
      reduce.removeEventListener("change", onBlur);
    };
  }, [router]);

  return (
    <>
      <div ref={flavour} className="v4-pull-flavour" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div ref={hint} className="v4-scroll-hint" aria-hidden="true">
        <span className="v4-scroll-prompt">
          {next ? `Scroll · ${next.title}` : "End of transmission"}
        </span>
        <div className="v4-scroll-target">
          <span ref={number} className="v4-scroll-number" />
          <span ref={heading} />
        </div>
        <span className="v4-scroll-rule" />
      </div>
    </>
  );
}
