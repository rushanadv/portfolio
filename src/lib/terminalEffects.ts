import { useSiteStore } from "@/store/useSiteStore";
import { playSound, playVoice } from "./audio";
import { gsap } from "./gsap";
import { scrollImmediately } from "./lenis";
import { terminalSignal } from "./terminalSignal";

let rewind: gsap.core.Tween | undefined;
let winkTimer: number | undefined;
let fireworksTimer: number | undefined;

export function reducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function toggleGodMode() {
  terminalSignal.godMode = !terminalSignal.godMode;
  document.documentElement.toggleAttribute(
    "data-signal-god",
    terminalSignal.godMode,
  );
  if (terminalSignal.godMode) {
    playSound("konami");
    playVoice("voice-god-mode");
  }
  return terminalSignal.godMode;
}

export function winkAvatar() {
  if (reducedMotion()) return;
  terminalSignal.winkAt = performance.now() / 1000;
  const root = document.documentElement;
  root.setAttribute("data-signal-wink", "");
  clearTimeout(winkTimer);
  winkTimer = window.setTimeout(
    () => root.removeAttribute("data-signal-wink"),
    850,
  );
}

export function launchGlyphFireworks() {
  playSound("hire-me-fireworks");
  playVoice("voice-hire-me");
  if (reducedMotion() || useSiteStore.getState().noFlash) return;
  terminalSignal.fireworksAt = performance.now() / 1000;
  const root = document.documentElement;
  root.removeAttribute("data-signal-fireworks");
  // Restart the fallback CSS animation on subsequent commands.
  void root.offsetWidth;
  root.setAttribute("data-signal-fireworks", "");
  clearTimeout(fireworksTimer);
  fireworksTimer = window.setTimeout(
    () => root.removeAttribute("data-signal-fireworks"),
    1400,
  );
}

export function rewindToTop() {
  if (rewind) return;
  const start = window.scrollY;
  if (!start || reducedMotion() || useSiteStore.getState().noFlash) {
    scrollImmediately(0);
    return;
  }
  const root = document.documentElement;
  const position = { progress: 0 };
  root.setAttribute("data-signal-rewind", "");
  playSound("vhs-rewind");
  const clean = () => {
    terminalSignal.rewind = 0;
    root.removeAttribute("data-signal-rewind");
    root.style.removeProperty("--rewind-strength");
    rewind = undefined;
  };
  rewind = gsap.to(position, {
    progress: 1,
    duration: 0.92,
    ease: "none",
    onUpdate: () => {
      const p = position.progress;
      terminalSignal.rewind = Math.pow(Math.sin(Math.PI * p), 0.45);
      root.style.setProperty(
        "--rewind-strength",
        terminalSignal.rewind.toFixed(3),
      );
      scrollImmediately(start * (1 - p * p * (3 - 2 * p)));
    },
    onComplete: clean,
    onInterrupt: clean,
  });
}

export function resetTerminalEffects() {
  rewind?.kill();
  clearTimeout(winkTimer);
  clearTimeout(fireworksTimer);
  terminalSignal.godMode = false;
  terminalSignal.winkAt = -Infinity;
  terminalSignal.fireworksAt = -Infinity;
  const root = document.documentElement;
  for (const effect of ["god", "wink", "fireworks"])
    root.removeAttribute(`data-signal-${effect}`);
}
