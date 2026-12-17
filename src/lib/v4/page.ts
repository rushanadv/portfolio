"use client";

import { scrollToElement } from "@/lib/lenis";

/** Mark `[data-reveal]` blocks as shown once they enter the screen, including ones added later. */
export function observeReveals() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (entry.target.hasAttribute("data-shown")) {
          observer.unobserve(entry.target);
          continue;
        }
        entry.target.setAttribute("data-shown", "");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );

  const scan = () => {
    const covering = Boolean(
      document.querySelector('.v4-transition[data-phase="cover"]'),
    );
    if (covering) return;
    document
      .querySelectorAll("[data-reveal]:not([data-shown])")
      .forEach((element) => observer.observe(element));
  };

  let timer = 0;
  const scheduleScan = () => {
    if (document.querySelector('.v4-transition[data-phase="cover"]')) {
      window.clearTimeout(timer);
      timer = window.setTimeout(scheduleScan, 120);
      return;
    }
    scan();
  };

  scheduleScan();
  const mutations = new MutationObserver(scheduleScan);
  mutations.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-phase"],
  });
  return () => {
    window.clearTimeout(timer);
    observer.disconnect();
    mutations.disconnect();
  };
}

/** Same-page `#anchor` links scroll smoothly and move focus to their target. */
export function bindAnchorLinks() {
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
  return () => document.removeEventListener("click", onClick);
}

/** Routes that use the v4 design (and its shared chrome). */
export function isV4Path(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  return (
    clean === "/" ||
    clean === "/projects" ||
    clean.startsWith("/projects/") ||
    clean === "/certificates" ||
    clean === "/robotics" ||
    clean === "/open-source" ||
    clean === "/track-record" ||
    clean === "/contact" ||
    clean === "/work" ||
    clean.startsWith("/work/")
  );
}
