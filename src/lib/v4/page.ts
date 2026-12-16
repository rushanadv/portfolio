"use client";

import { scrollToElement } from "@/lib/lenis";

/** Mark `[data-reveal]` blocks as shown once they enter the screen, including ones added later. */
export function observeReveals() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.setAttribute("data-shown", "");
          observer.unobserve(entry.target);
        }
    },
    { rootMargin: "0px 0px -10% 0px" },
  );
  const scan = () =>
    document
      .querySelectorAll("[data-reveal]:not([data-shown])")
      .forEach((element) => observer.observe(element));
  scan();
  const mutations = new MutationObserver(scan);
  mutations.observe(document.body, { childList: true, subtree: true });
  return () => {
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
  return path === "/" || path === "/work" || path.startsWith("/work/");
}
