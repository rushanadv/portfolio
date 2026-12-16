import { Vector2 } from "three";

export const cameraZ = 20;

/** Shared per-frame stage metrics (never React state). */
export const stageState = {
  /** Size of the visible plane at z = 0, in world units. */
  view: new Vector2(1, 1),
  /** World units per CSS pixel at z = 0. */
  unit: 1,
  /** True while the active formation is visible on screen. */
  activeVisible: true,
};

/** Convert an element's on-screen box to a centre and width/height at z = 0. */
export function elementToWorld(element: Element) {
  const rect = element.getBoundingClientRect();
  const k = stageState.unit;
  return {
    x: (rect.left + rect.width / 2 - innerWidth / 2) * k,
    y: -(rect.top + rect.height / 2 - innerHeight / 2) * k,
    width: rect.width * k,
    height: rect.height * k,
    onScreen: rect.bottom > -40 && rect.top < innerHeight + 40,
  };
}
