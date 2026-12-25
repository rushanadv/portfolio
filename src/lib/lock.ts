import type Lenis from "lenis";
import { stops } from "./stage";

/** Gathers itself, sweeps across, and settles slowly. */
const glide = (t: number) => 1 - Math.pow(1 - Math.pow(t, 1.6), 2.7);
/** After a finger, which has already set the page in motion. */
const land = (t: number) => 1 - Math.pow(1 - t, 3.4);
/** How far a wheel must turn before the page goes: two notches, or one real flick. */
const effort = 190;
/** How far the page leans in the meantime, in shares of the screen. */
const lean = 0.1;

/**
 * One gesture is one section. A scene is complete at exactly one place. The page
 * leans while the visitor pushes, and with enough of a push it carries on to the
 * next one by itself; with less it falls back. Sections with more to read
 * than fits the screen scroll freely, and let go at their ends.
 */
export function lockScroll(scroll: Lenis) {
  const events = new AbortController();
  const { signal } = events;
  let moving: { from: number; to: number } | null = null;
  /** The gesture that moved the page is used up; its momentum does nothing. */
  let spent = false;
  let last = 0;
  let size = 0;
  let peak = 0;
  let way = 0;
  let push = 0;
  /** Where the page rested before it began to lean. */
  let base: number | null = null;
  let quietAt = 0;
  let lastY = window.scrollY;
  let heading = 1;

  const free = () =>
    stops.list.length > 1 && !document.querySelector("dialog[open]");
  const at = (y: number) =>
    stops.list.find(({ from, to }) => y >= from - 2 && y <= to + 2);
  const beyond = (y: number, direction: number) =>
    direction > 0
      ? stops.list.find(({ from }) => from > y + 2)?.from
      : stops.list.findLast(({ to }) => to < y - 2)?.to;

  const go = (to: number | undefined, seconds?: number, easing = glide) => {
    if (to === undefined) return;
    seconds ??= at(to)?.slow ? 2.2 : 1.8;
    const step = { from: window.scrollY, to };
    moving = step;
    spent = true;
    push = 0;
    base = null;
    scroll.scrollTo(to, {
      duration: seconds,
      easing,
      force: true,
      onComplete: () => {
        if (moving === step) moving = null;
      },
    });
  };
  const done = () =>
    moving
      ? (window.scrollY - moving.from) / (moving.to - moving.from || 1)
      : 1;
  /** Another gesture while the page moves: go one further, or turn around. */
  const again = (direction: number) => {
    const ahead = Math.sign(moving!.to - moving!.from);
    if (direction === ahead) {
      // A section with more to read is never skipped.
      const next = at(moving!.to);
      const long = next && next.to - next.from > 4;
      const entering =
        long && Math.abs(moving!.to - (ahead > 0 ? next.to : next.from)) > 2;
      if (done() > 0.72 && !entering) go(beyond(moving!.to, direction));
    } else if (done() > 0.2) go(beyond(moving!.to, direction));
  };

  /** Returns false when the page should not scroll by itself. */
  const wheel = (deltaY: number, event: WheelEvent) => {
    if (event.ctrlKey || !deltaY || !free()) return true;
    const now = performance.now();
    const amount = Math.abs(deltaY);
    const direction = Math.sign(deltaY);
    const gap = now - last > 140 || direction !== way;
    if (gap) peak = 0;
    if (direction !== way) push = 0;
    peak = Math.max(peak, amount);
    // Momentum only fades. Anything else is a hand.
    const fresh =
      gap || amount > size * 1.6 + 6 || (peak > 30 && amount > peak * 0.9);
    last = now;
    size = amount;
    way = direction;
    const hold = () => {
      event.preventDefault();
      return false;
    };
    if (moving) {
      if (fresh) again(direction);
      return hold();
    }
    if (spent && !fresh) return hold();
    spent = false;

    const y = base ?? scroll.targetScroll;
    const here = at(y);
    if (here && here.to - here.from > 4) {
      const edge = direction > 0 ? here.to : here.from;
      const room = Math.abs(edge - y);
      if (room > 2) {
        if (amount < room) return true;
        // Stop at the end first. The next push goes on.
        scroll.scrollTo(edge, { lerp: 0.11, programmatic: false });
        push = 0;
        spent = true;
        return hold();
      }
    }
    const next = beyond(y, direction);
    if (next === undefined) return hold();
    push += amount;
    if (push >= effort) go(next);
    else {
      base = y;
      scroll.scrollTo(
        y + direction * window.innerHeight * lean * Math.sqrt(push / effort),
        { lerp: 0.14, force: true },
      );
    }
    return hold();
  };

  const typing = (target: EventTarget | null) =>
    (target as Element | null)?.closest?.(
      "input, textarea, select, video, dialog, .jack",
    );
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const { key, target } = event;
      const space = key === " ";
      const direction =
        key === "ArrowDown" || key === "PageDown" || (space && !event.shiftKey)
          ? 1
          : key === "ArrowUp" || key === "PageUp" || space
            ? -1
            : 0;
      if (!direction || event.defaultPrevented || typing(target) || !free())
        return;
      if (space && (target as Element).closest("a, button")) return;
      if (moving) {
        event.preventDefault();
        if (!event.repeat) again(direction);
        return;
      }
      const y = base ?? window.scrollY;
      const here = at(y);
      const room = here ? (direction > 0 ? here.to - y : y - here.from) : 0;
      if (room > 2) return;
      event.preventDefault();
      go(beyond(y, direction));
    },
    { signal },
  );

  let finger: {
    x: number;
    y: number;
    /** Where the page was, once it follows the finger. */
    page: number | null;
    decided: boolean;
    lastY: number;
    lastAt: number;
    speed: number;
  } | null = null;
  window.addEventListener(
    "touchstart",
    (event) => {
      const [touch] = event.touches;
      finger =
        event.touches.length === 1 && free() && !typing(event.target)
          ? {
              x: touch.clientX,
              y: touch.clientY,
              page: null,
              decided: false,
              lastY: touch.clientY,
              lastAt: performance.now(),
              speed: 0,
            }
          : null;
    },
    { passive: true, signal },
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      if (!finger || event.touches.length > 1) return;
      const { clientX, clientY } = event.touches[0];
      const moved = finger.y - clientY;
      if (!finger.decided) {
        if (Math.hypot(clientX - finger.x, moved) < 5) return;
        finger.decided = true;
        const y = window.scrollY;
        const here = at(y);
        const room = here ? (moved > 0 ? here.to - y : y - here.from) : 0;
        const upright = Math.abs(moved) > Math.abs(clientX - finger.x);
        if (upright && event.cancelable && (moving || room <= 2)) {
          moving = null;
          finger.page = y;
          finger.y = clientY;
        }
      }
      if (finger.page === null) return;
      event.preventDefault();
      const now = performance.now();
      const speed = (finger.lastY - clientY) / Math.max(1, now - finger.lastAt);
      finger.speed += (speed - finger.speed) * 0.5;
      finger.lastY = clientY;
      finger.lastAt = now;
      const low = beyond(finger.page, -1) ?? 0;
      const high = beyond(finger.page, 1) ?? finger.page;
      scroll.scrollTo(
        Math.max(low, Math.min(high, finger.page + finger.y - clientY)),
        { immediate: true, force: true },
      );
    },
    { passive: false, signal },
  );
  const lift = () => {
    const { page, speed, lastAt } = finger ?? { page: null };
    finger = null;
    quietAt = performance.now();
    if (page === null) return;
    const y = window.scrollY;
    const moved = y - page;
    const flick =
      performance.now() - lastAt! < 90 &&
      Math.abs(speed!) > 0.3 &&
      Math.abs(moved) > window.innerHeight * 0.07
        ? Math.sign(speed!)
        : 0;
    const far = Math.abs(moved) > window.innerHeight * 0.2;
    const direction = flick || (far ? Math.sign(moved) : 0);
    // Without a clear push it falls back to where it was.
    const back = at(page) ? page : beyond(page, heading);
    go(
      direction && direction === Math.sign(moved) ? beyond(y, direction) : back,
      1.45,
      land,
    );
  };
  window.addEventListener("touchend", lift, { signal });
  window.addEventListener("touchcancel", lift, { signal });

  return {
    wheel,
    /** Whether the page is inside a section that asks to be read slowly. */
    slow: () => !moving && !!at(window.scrollY)?.slow,
    /** Every frame: a page left between two sections, by a scrollbar or a long swipe, moves on. */
    frame() {
      const y = window.scrollY;
      const now = performance.now();
      if (Math.abs(y - lastY) > 0.5) {
        heading = Math.sign(y - lastY);
        quietAt = now;
      }
      lastY = y;
      if (moving && Math.abs(y - moving.to) < 1) moving = null;
      if (base !== null && !moving) {
        // Not pushed far enough: it falls back to where it was.
        if (now - last > 260) {
          go(base, 0.7, land);
          spent = false;
        }
        return;
      }
      if (moving || finger || now - quietAt < 220 || !free() || at(y)) return;
      const [ahead, behind] = [beyond(y, heading), beyond(y, -heading)];
      const begun =
        behind === undefined ||
        Math.abs(y - behind) > window.innerHeight * 0.12;
      go(begun ? (ahead ?? behind) : behind, 1.1);
    },
    stop: () => events.abort(),
  };
}
