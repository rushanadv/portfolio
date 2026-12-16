import { Vector2 } from "three";

export const cameraZ = 20;

export interface WorldBox {
  x: number;
  y: number;
  width: number;
  height: number;
  onScreen: boolean;
}

/** Shared per-frame stage metrics (never React state). */
export const stageState = {
  /** Size of the visible plane at z = 0, in world units. */
  view: new Vector2(1, 1),
  /** World units per CSS pixel at z = 0. */
  unit: 1,
  /** True while the active formation is visible on screen. */
  activeVisible: true,
  /** True while the canvas container intersects the viewport. */
  canvasInView: true,
};

/** Zero-allocation box conversion writing directly into `out`. */
export function elementToWorldInto(element: Element, out: WorldBox): WorldBox {
  const rect = element.getBoundingClientRect();
  const k = stageState.unit;
  out.x = (rect.left + rect.width / 2 - innerWidth / 2) * k;
  out.y = -(rect.top + rect.height / 2 - innerHeight / 2) * k;
  out.width = rect.width * k;
  out.height = rect.height * k;
  out.onScreen = rect.bottom > -40 && rect.top < innerHeight + 40;
  return out;
}

/** Convert an element's on-screen box to a centre and width/height at z = 0. */
export function elementToWorld(element: Element): WorldBox {
  return elementToWorldInto(element, {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    onScreen: false,
  });
}
