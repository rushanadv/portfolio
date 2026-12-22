import { Vector3 } from "three";
import type { Shape } from "./shapes";

/** How many pieces an object breaks into. */
export const pieces = 14;
/** Loose text lies further back than this and belongs to no piece. */
const back = -0.39;

type Point = [x: number, y: number, z: number];
const samples = new WeakMap<Shape, Point[]>();

/** A few hundred characters that stand for the whole object. */
function sample(shape: Shape) {
  let points = samples.get(shape);
  if (points) return points;
  points = [];
  const { place } = shape;
  // Characters are stored in random order, so the first ones will do.
  const step = Math.max(4, Math.floor(place.length / 4 / 900) * 4);
  for (let i = 0; i < place.length; i += step)
    if (place[i + 2] > back)
      points.push([place[i], place[i + 1], place[i + 2]]);
  samples.set(shape, points);
  return points;
}

/** Whether this spot, in the shape's own space, is on the object. */
export const touches = (shape: Shape, x: number, y: number) =>
  sample(shape).some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 < 0.008);

const nearest = (centres: Point[], x: number, y: number, z: number) => {
  let best = 0;
  let least = Infinity;
  for (let i = 0; i < centres.length; i++) {
    const [a, b, c] = centres[i];
    const far = (a - x) ** 2 + (b - y) ** 2 + (c - z) ** 2;
    if (far < least) {
      least = far;
      best = i;
    }
  }
  return best;
};

/** Breaks an object into solid pieces: which one each character is in, and where each piece flies. */
export function breakUp(
  shape: Shape,
  place: Float32Array,
  piece: Float32Array,
  at: Vector3[],
  to: Vector3[],
  turn: Vector3[],
) {
  const points = sample(shape);
  if (!points.length) return void piece.fill(-1);
  let centres = Array.from(
    { length: pieces },
    () => points[Math.floor(Math.random() * points.length)],
  );
  // Even the pieces out, but not quite: a few rounds leave them irregular.
  for (let round = 0; round < 3; round++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (const [x, y, z] of points) {
      const sum = sums[nearest(centres, x, y, z)];
      sum[0] += x;
      sum[1] += y;
      sum[2] += z;
      sum[3]++;
    }
    centres = centres.map((centre, i) => {
      const [x, y, z, n] = sums[i];
      return n ? [x / n, y / n, z / n] : centre;
    });
  }
  const middle = new Vector3();
  for (const [x, y, z] of points) middle.add(new Vector3(x, y, z));
  middle.divideScalar(points.length);

  const some = () => Math.random() - 0.5;
  centres.forEach((centre, i) => {
    at[i].set(...centre);
    to[i]
      .copy(at[i])
      .sub(middle)
      .multiplyScalar(0.5)
      .add(new Vector3(some() * 0.2, some() * 0.2, some() * 0.9));
    turn[i].set(some() * 1.7, some() * 1.7, some() * 1.1);
  });
  for (let i = 0; i < piece.length; i++) {
    const [x, y, z] = [place[i * 4], place[i * 4 + 1], place[i * 4 + 2]];
    piece[i] = z > back ? nearest(centres, x, y, z) : -1;
  }
}

/** Calls `start` when the visitor presses and holds an object, and `end` when they let go. */
export function watchHold({
  hit,
  start,
  end,
}: {
  hit: (clientX: number, clientY: number) => boolean;
  start: () => void;
  end: () => void;
}) {
  const root = document.documentElement;
  let timer = 0;
  let pressed: { id: number; x: number; y: number } | null = null;
  let holding = false;

  const free = (target: EventTarget | null) =>
    !(target as Element | null)?.closest?.(
      "a, button, input, textarea, label, dialog",
    );
  const down = (event: PointerEvent) => {
    if (!event.isPrimary || event.button || !free(event.target)) return;
    if (!hit(event.clientX, event.clientY)) return;
    pressed = { id: event.pointerId, x: event.clientX, y: event.clientY };
    // Before the browser starts selecting text.
    root.classList.add("holding");
    // A finger may only be starting to scroll.
    timer = window.setTimeout(
      () => {
        holding = true;
        start();
      },
      event.pointerType === "mouse" ? 80 : 200,
    );
  };
  const stop = () => {
    clearTimeout(timer);
    pressed = null;
    root.classList.remove("holding");
    if (holding) end();
    holding = false;
  };
  const up = (event: PointerEvent) => {
    if (pressed?.id === event.pointerId) stop();
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && !pressed)
      root.classList.toggle(
        "can-hold",
        free(event.target) && hit(event.clientX, event.clientY),
      );
    if (
      pressed?.id === event.pointerId &&
      !holding &&
      event.pointerType !== "mouse" &&
      Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 10
    )
      stop();
  };
  // A long press on a phone would open the browser's own menu.
  const menu = (event: Event) => {
    if (pressed) event.preventDefault();
  };
  const listeners = [
    ["pointerdown", down],
    ["pointerup", up],
    ["pointercancel", up],
    ["pointermove", move],
    ["contextmenu", menu],
    ["blur", stop],
  ] as [string, EventListener][];
  for (const [name, listener] of listeners)
    window.addEventListener(name, listener);
  return {
    /** Lets go for the visitor, when the object leaves the stage. */
    stop,
    destroy() {
      stop();
      root.classList.remove("can-hold");
      for (const [name, listener] of listeners)
        window.removeEventListener(name, listener);
    },
  };
}
