import Lenis from "lenis";
import type { Section } from "@/store/useSiteStore";
import { gsap, registerScrollTrigger, ScrollTrigger } from "./gsap";

export const scrollSignal = { progress: 0, section: 0, velocity: 0 };
let lenis: Lenis | undefined;

export function readLenisVelocity() {
  return lenis?.velocity;
}

export function startSmoothScroll() {
  registerScrollTrigger();
  const instance = new Lenis({ autoRaf: false, duration: 1.15 });
  const tick = (seconds: number) => instance.raf(seconds * 1000);
  const update = () => ScrollTrigger.update();
  const removeListener = instance.on("scroll", update);
  lenis = instance;
  gsap.ticker.lagSmoothing(0);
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

export function scrollImmediately(top: number) {
  if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: "instant" });
}
