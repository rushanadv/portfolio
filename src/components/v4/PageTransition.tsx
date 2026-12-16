"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { isV4Path } from "@/lib/v4/page";

const coverMs = 720;
const revealMs = 760;

function titleFor(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  if (clean === "/") return site.name;
  if (clean === "/work") return "Archive";
  const slug = clean.split("/")[2];
  return site.projects.find((project) => project.slug === slug)?.title ?? "";
}

type Phase = "idle" | "cover" | "reveal";

/**
 * Between v4 pages an ink panel wipes up over the page, carrying the
 * destination's title, then wipes away once the new route has painted.
 * Back/forward navigation and reduced motion skip it (instant).
 */
export function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const [title, setTitle] = useState("");
  const pending = useRef<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clearTimers = () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current.length = 0;
    };
    const later = (callback: () => void, ms: number) =>
      timers.current.push(window.setTimeout(callback, ms));

    const onPopState = () => {
      clearTimers();
      pending.current = null;
      setPhase("idle");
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
      if (!link || (link.target && link.target !== "_self")) return;
      if (link.hasAttribute("download")) return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !isV4Path(url.pathname)) return;
      if (url.pathname === location.pathname) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      // Ours now: stop Next's Link (it checks defaultPrevented) and the browser.
      event.preventDefault();
      if (pending.current) return;
      clearTimers();
      pending.current = url.pathname;
      router.prefetch(url.pathname);
      setTitle(titleFor(url.pathname));
      setPhase("cover");
      later(
        () =>
          router.push(url.pathname + url.search + url.hash, { scroll: false }),
        coverMs,
      );
      // Fail-safe: never leave the panel up if the route is slow or fails.
      later(() => {
        if (!pending.current) return;
        pending.current = null;
        setPhase("reveal");
        later(() => setPhase("idle"), revealMs);
      }, coverMs + 6000);
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
      clearTimers();
    };
  }, [router]);

  // The new route has rendered: wait two frames for paint, then wipe away.
  useEffect(() => {
    if (!pending.current) return;
    pending.current = null;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.length = 0;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        setPhase("reveal");
        timers.current.push(
          window.setTimeout(() => setPhase("idle"), revealMs),
        );
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <div className="v4-transition" data-phase={phase} aria-hidden="true">
      <p className="v4-label">{site.name}</p>
      <span className="v4-transition-title">
        <span>{title}</span>
      </span>
      <span className="v4-transition-bar" />
    </div>
  );
}
