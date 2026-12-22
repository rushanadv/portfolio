import type Lenis from "lenis";
import { restingPlace } from "./stage";

/**
 * Never leaves the page halfway between two scenes. Once the visitor stops
 * scrolling in a gap, the page carries on, the way they were going, to the next
 * complete scene. Returns the function to call every frame.
 */
export function settleScroll(scroll: Lenis) {
  let direction = 1;
  let due = Infinity;
  let held = false;
  let handsOn = -Infinity;
  let lastY = window.scrollY;
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };

  const offWheel = scroll.on("virtual-scroll", ({ deltaY, event }) => {
    if (event.type !== "wheel" || (event as WheelEvent).ctrlKey || !deltaY)
      return;
    direction = Math.sign(deltaY);
    due = performance.now() + 140;
  });
  const touch = (event: TouchEvent) => {
    held = event.touches.length > 0;
    handsOn = performance.now();
    due = held ? Infinity : handsOn + 160;
  };
  window.addEventListener("touchstart", touch, options);
  window.addEventListener("touchend", touch, options);
  window.addEventListener("touchcancel", touch, options);
  window.addEventListener(
    "keydown",
    () => (handsOn = performance.now()),
    options,
  );

  return {
    frame() {
      const now = performance.now();
      const y = window.scrollY;
      const gliding = scroll.isScrolling === "smooth";
      // Touch and keys scroll natively. So does dragging the scrollbar, which
      // gets a longer wait because it cannot be told apart from a pause.
      if (!gliding && Math.abs(y - lastY) > 0.5) {
        direction = Math.sign(y - lastY);
        due = now + (now - handsOn < 3000 ? 160 : 700);
      }
      lastY = y;
      if (now < due || held || scroll.isStopped) return;
      due = Infinity;
      const place = restingPlace(gliding ? scroll.targetScroll : y, direction);
      if (place !== null) scroll.scrollTo(place, { lerp: 0.075 });
    },
    stop() {
      offWheel();
      events.abort();
    },
  };
}
