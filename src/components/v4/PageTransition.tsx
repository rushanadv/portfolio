"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { dots } from "@/lib/dots/api";
import { dotsRuntime } from "@/lib/dots/config";
import { getSpotlightFormationId } from "@/lib/dots/siteFormations";
import { isV4Path } from "@/lib/v4/page";
import { playWhoosh } from "@/lib/v4/sound";
import {
  sectionForPath,
  sectionFormations,
  v4Sections,
  v4Signal,
  type V4Section,
} from "@/lib/v4/store";

const TX_OUT_MS = 300;
const TX_FLIGHT_MS = 620;
const TX_IN_MS = 360;

const SECTION_TX_ID: Record<V4Section, number> = {
  me: 1,
  projects: 2,
  certificates: 3,
  robotics: 4,
  opensource: 5,
  "track-record": 6,
  contact: 7,
};

type NavigateListener = (
  href: string,
  onFailure?: () => void,
  pulled?: boolean,
) => void;
let activeNavigator: NavigateListener | null = null;

/** Programmatic navigation with the same dots + type transition as TransitionLink. */
export function navigateWithTransition(
  href: string,
  onFailure?: () => void,
  pulled = false,
) {
  if (activeNavigator) {
    activeNavigator(href, onFailure, pulled);
  } else if (typeof window !== "undefined") {
    window.location.assign(href);
  }
}

function resolveDestination(pathname: string) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean.startsWith("/projects/") || clean.startsWith("/work/")) {
    const slug = clean.split("/")[2] ?? "";
    const targetSlug = slug || "docsdrive";
    return {
      section: "projects" as V4Section,
      formation: getSpotlightFormationId(targetSlug, "auto"),
      txId: 2,
      index: v4Sections.indexOf("projects"),
    };
  }
  const section = sectionForPath(clean);
  return {
    section,
    formation: sectionFormations[section],
    txId: SECTION_TX_ID[section],
    index: v4Sections.indexOf(section),
  };
}

type Phase = "idle" | "out" | "in";

/**
 * Coordinates multi-page transitions across the persistent particle canvas:
 * 1. Current DOM type slides and clips out (~300ms) while canvas stays visible.
 * 2. dots.morphTo(next) + destination flavour run across route push (~620ms).
 * 3. Incoming page reveals over the forming particle shape (<= 1.2s total, interruptible).
 */
export function PageTransition() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [phase, setPhase] = useState<Phase>("idle");
  const [destTxId, setDestTxId] = useState(0);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  const currentPathRef = useRef(pathname);
  currentPathRef.current = pathname;

  const seqRef = useRef(0);
  const pendingPathRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef(0);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-page-tx", phase);
    root.setAttribute("data-page-tx-dir", direction);
    if (destTxId) {
      root.setAttribute("data-page-tx-id", String(destTxId));
    } else {
      root.removeAttribute("data-page-tx-id");
    }
    return () => {
      if (phase === "idle") {
        root.removeAttribute("data-page-tx");
        root.removeAttribute("data-page-tx-id");
        root.removeAttribute("data-page-tx-dir");
      }
    };
  }, [phase, destTxId, direction]);

  useEffect(() => {
    const clearPending = () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current.length = 0;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      v4Signal.transition.id = 0;
      v4Signal.transition.progress = 0;
    };

    const later = (cb: () => void, ms: number) => {
      timersRef.current.push(window.setTimeout(cb, ms));
    };

    const runFlavourPulse = (txId: number, seq: number, reduced: boolean) => {
      if (reduced) {
        v4Signal.transition.id = 0;
        v4Signal.transition.progress = 0;
        return;
      }
      const simple =
        window.innerWidth < 768 || dotsRuntime.tier === "low" ? 1 : 0;
      v4Signal.transition.id = txId;
      v4Signal.transition.variant = 0;
      v4Signal.transition.simple = simple;
      v4Signal.transition.progress = 0.01;
      const start = performance.now();
      const tick = (now: number) => {
        if (seq !== seqRef.current) return;
        const t = Math.min(1, (now - start) / TX_FLIGHT_MS);
        v4Signal.transition.progress = t;
        if (t < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          v4Signal.transition.id = 0;
          v4Signal.transition.progress = 0;
          rafRef.current = 0;
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    };

    const startNavigation: NavigateListener = (href, onFailure, pulled) => {
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || !isV4Path(url.pathname)) {
        window.location.assign(url.href);
        return;
      }
      if (
        url.pathname === currentPathRef.current &&
        url.search === window.location.search
      ) {
        if (url.hash) {
          const el = document.getElementById(url.hash.slice(1));
          el?.scrollIntoView({ behavior: "smooth" });
        }
        return;
      }

      const seq = ++seqRef.current;
      clearPending();

      const fromDest = resolveDestination(currentPathRef.current);
      const toDest = resolveDestination(url.pathname);
      setDirection(toDest.index < fromDest.index ? "back" : "forward");
      setDestTxId(toDest.txId);

      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const normalizedTarget = url.pathname + url.search + url.hash;
      pendingPathRef.current = url.pathname.replace(/\/+$/, "") || "/";
      router.prefetch(normalizedTarget);

      // The expanded panel and the incoming banner already share a frame.
      // Keep the new banner visible on its first paint instead of applying the outlet clip.
      const isStripExpand =
        currentPathRef.current === "/projects" &&
        v4Signal.strip.expanding &&
        url.pathname === `/projects/${v4Signal.strip.lastSlug}`;
      if (isStripExpand || pulled) {
        if (isStripExpand)
          void dots
            .morphTo(toDest.formation, {
              duration: 420,
              holdMs: 80,
              cancelOnScroll: false,
            })
            .catch(() => {});
        router.push(normalizedTarget, { scroll: true });
        later(() => {
          if (seq !== seqRef.current || !pendingPathRef.current) return;
          pendingPathRef.current = null;
          setDestTxId(0);
          onFailure?.();
        }, 3500);
        return;
      }

      if (reduced) {
        setPhase("out");
        void dots
          .morphTo(toDest.formation, {
            duration: 1,
            holdMs: 40,
            cancelOnScroll: false,
          })
          .catch(() => {});
        later(() => {
          if (seq !== seqRef.current) return;
          router.push(normalizedTarget, { scroll: true });
        }, 110);
        later(() => {
          if (seq !== seqRef.current) return;
          setPhase("idle");
          setDestTxId(0);
        }, 400);
        later(() => {
          if (seq !== seqRef.current || !pendingPathRef.current) return;
          pendingPathRef.current = null;
          onFailure?.();
        }, 3500);
        return;
      }

      setPhase("out");
      playWhoosh(true);

      later(() => {
        if (seq !== seqRef.current) return;
        runFlavourPulse(toDest.txId, seq, false);
        void dots
          .morphTo(toDest.formation, {
            duration: TX_FLIGHT_MS,
            holdMs: 140,
            cancelOnScroll: false,
          })
          .catch(() => {});
        router.push(normalizedTarget, { scroll: true });
      }, TX_OUT_MS);

      // Fail-safe so the UI never stays clipped out if Next route fetch stalls.
      later(() => {
        if (seq !== seqRef.current || !pendingPathRef.current) return;
        pendingPathRef.current = null;
        clearPending();
        setPhase("in");
        later(() => {
          if (seq === seqRef.current) {
            setPhase("idle");
            setDestTxId(0);
          }
        }, TX_IN_MS);
      }, TX_OUT_MS + 3500);
    };

    activeNavigator = startNavigation;

    const onPopState = () => {
      seqRef.current++;
      pendingPathRef.current = null;
      clearPending();
      setPhase("in");
      later(() => {
        setPhase("idle");
        setDestTxId(0);
      }, TX_IN_MS);
    };

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = (event.target as Element | null)?.closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (
        !link ||
        link.hasAttribute("data-transition-link") ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download")
      ) {
        return;
      }
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !isV4Path(url.pathname)) return;
      if (url.pathname === location.pathname && !url.hash) return;
      if (url.pathname === location.pathname && url.hash) return;
      event.preventDefault();
      startNavigation(url.pathname + url.search + url.hash);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      if (activeNavigator === startNavigation) activeNavigator = null;
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      clearPending();
    };
  }, [router]);

  // Complete reveal once the incoming pathname commits.
  useEffect(() => {
    const clean = (pathname || "/").replace(/\/+$/, "") || "/";
    if (!pendingPathRef.current) return;
    if (
      pendingPathRef.current !== clean &&
      !(
        clean.startsWith("/projects/") &&
        pendingPathRef.current.startsWith("/work/")
      )
    ) {
      return;
    }
    pendingPathRef.current = null;
    const seq = seqRef.current;
    const frame = requestAnimationFrame(() => {
      if (seq !== seqRef.current) return;
      setPhase("in");
      const done = window.setTimeout(() => {
        if (seq !== seqRef.current) return;
        setPhase("idle");
        setDestTxId(0);
        v4Signal.transition.id = 0;
        v4Signal.transition.progress = 0;
      }, TX_IN_MS);
      timersRef.current.push(done);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <div
      className="v4-page-tx"
      data-phase={phase}
      data-tx-id={destTxId || undefined}
      aria-hidden="true"
    >
      <span className="v4-page-tx-scan" />
      <span className="v4-page-tx-flash" />
    </div>
  );
}
