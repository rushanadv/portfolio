export const signalIdle = { active: false };

const listeners = new Set<(active: boolean) => void>();
const headings = new Set<(count: number) => void>();

export function subscribeSignalIdle(listener: (active: boolean) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function registerIdleHeading(twitch: (count: number) => void) {
  headings.add(twitch);
  return () => {
    headings.delete(twitch);
  };
}

export function startSignalIdle(isLive: () => boolean) {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let arm = 0;
  let end = 0;
  let glyphs = 0;

  function setActive(active: boolean) {
    if (signalIdle.active === active) return;
    signalIdle.active = active;
    if (!active) for (const twitch of headings) twitch(0);
    for (const listener of listeners) listener(active);
  }

  function queueTwitch(delay: number) {
    glyphs = window.setTimeout(() => {
      const count = 1 + Math.floor(Math.random() * 3);
      for (const twitch of headings) twitch(count);
      if (signalIdle.active) queueTwitch(2100 + Math.random() * 750);
    }, delay);
  }

  function stop() {
    window.clearTimeout(arm);
    window.clearTimeout(end);
    window.clearTimeout(glyphs);
    setActive(false);
  }

  function restart(event?: Event) {
    stop();
    if (document.hidden || !fine.matches || !motion.matches || !isLive())
      return;
    if (
      event?.type === "touchstart" ||
      (event instanceof PointerEvent && event.pointerType === "touch")
    )
      return;
    arm = window.setTimeout(() => {
      setActive(true);
      queueTwitch(0);
    }, 6000);
    // Yield to the independent 30 second screensaver.
    end = window.setTimeout(stop, 30000);
  }

  const inputs = [
    "pointermove",
    "pointerdown",
    "wheel",
    "scroll",
    "keydown",
    "touchstart",
  ];
  for (const event of inputs)
    window.addEventListener(event, restart, { capture: true, passive: true });
  document.addEventListener("visibilitychange", restart);
  fine.addEventListener("change", restart);
  motion.addEventListener("change", restart);
  restart();
  return {
    restart,
    destroy() {
      stop();
      for (const event of inputs)
        window.removeEventListener(event, restart, true);
      document.removeEventListener("visibilitychange", restart);
      fine.removeEventListener("change", restart);
      motion.removeEventListener("change", restart);
    },
  };
}
