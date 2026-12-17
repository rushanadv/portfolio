import Lenis from "lenis";
import { gsap, registerScrollTrigger, ScrollTrigger } from "./gsap";

let lenis: Lenis | undefined;
const frameListeners = new Set<(seconds: number) => void>();

/**
 * Run a callback once per frame, after Lenis has written the scroll position
 * (or on the plain GSAP ticker while smooth scrolling is off), so WebGL that
 * tracks DOM elements never lags a frame behind the page.
 */
export function onScrollFrame(callback: (seconds: number) => void) {
  frameListeners.add(callback);
  const fallback = (seconds: number) => {
    if (!lenis) callback(seconds);
  };
  gsap.ticker.add(fallback);
  return () => {
    frameListeners.delete(callback);
    gsap.ticker.remove(fallback);
  };
}

/** Hold smooth scrolling while a modal owns the page; returns the release. */
export function holdSmoothScroll() {
  lenis?.stop();
  return () => {
    lenis?.start();
  };
}

export function startSmoothScroll() {
  registerScrollTrigger();
  const instance = new Lenis({ autoRaf: false, duration: 1.15 });
  const tick = (seconds: number) => {
    instance.raf(seconds * 1000);
    frameListeners.forEach((listener) => listener(seconds));
  };
  const update = () => ScrollTrigger.update();
  const removeListener = instance.on("scroll", update);
  lenis = instance;
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    removeListener();
    instance.destroy();
    lenis = undefined;
  };
}

/** Smooth-scroll to any element (falls back to native scrolling). */
export function scrollToElement(
  target: HTMLElement,
  offset = 0,
  immediate = false,
) {
  const txEnd =
    offset === 0 && target.dataset?.txEndY
      ? Number(target.dataset.txEndY)
      : NaN;
  if (Number.isFinite(txEnd)) {
    if (lenis) lenis.scrollTo(txEnd, { immediate, force: immediate });
    else
      window.scrollTo({
        top: txEnd,
        behavior: immediate ? "instant" : "smooth",
      });
    return;
  }
  if (lenis) lenis.scrollTo(target, { offset, immediate, force: immediate });
  else target.scrollIntoView({ behavior: immediate ? "instant" : "smooth" });
}
