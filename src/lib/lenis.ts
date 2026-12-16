import Lenis from "lenis";
import type { Section } from "@/store/useSiteStore";
import { gsap, registerScrollTrigger, ScrollTrigger } from "./gsap";

export const scrollSignal = { progress: 0, section: 0, velocity: 0 };
let lenis: Lenis | undefined;
let destructLocked = false;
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

export function lockDestructScroll() {
  const html = document.documentElement;
  const overflow = html.style.overflow;
  destructLocked = true;
  lenis?.stop();
  html.style.overflow = "hidden";
  return () => {
    destructLocked = false;
    html.style.overflow = overflow;
    lenis?.start();
  };
}

/** Hold smooth scrolling while a modal owns the page; returns the release. */
export function holdSmoothScroll() {
  lenis?.stop();
  return () => {
    if (!destructLocked) lenis?.start();
  };
}

export function readLenisVelocity() {
  return lenis?.velocity;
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
  if (destructLocked) instance.stop();
  gsap.ticker.add(tick);
  return () => {
    gsap.ticker.remove(tick);
    removeListener();
    instance.destroy();
    lenis = undefined;
  };
}

export function scrollToSection(section: Section) {
  const target = document.getElementById(section);
  if (!target) return;
  target.focus({ preventScroll: true });
  if (lenis) {
    lenis.scrollTo(target);
  } else {
    target.scrollIntoView();
  }
}

/** v4: smooth-scroll to any element (falls back to native scrolling). */
export function scrollToElement(
  target: HTMLElement,
  offset = 0,
  immediate = false,
) {
  if (lenis) lenis.scrollTo(target, { offset, immediate, force: immediate });
  else target.scrollIntoView({ behavior: immediate ? "instant" : "smooth" });
}

export function scrollImmediately(top: number) {
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: "instant" });
}
