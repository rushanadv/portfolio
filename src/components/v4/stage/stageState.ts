import { Vector2 } from "three";

export const cameraZ = 20;
export const stageFov = 30;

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

let boxes = new WeakMap<
  Element,
  {
    top: number;
    right: number;
    bottom: number;
    left: number;
    width: number;
    height: number;
  }
>();

export function invalidateStageBoxes() {
  boxes = new WeakMap();
}

/** Measure in document coordinates so scrolling can reuse the same bounds. */
export function getStageBox(element: Element) {
  // An anchor with a separate scroll trigger can stick as the document moves.
  const followsScroll = element.hasAttribute("data-dots-trigger");
  const cached = followsScroll ? undefined : boxes.get(element);
  if (cached) return cached;
  const rect = element.getBoundingClientRect();
  const box = {
    top: rect.top + window.scrollY,
    bottom: rect.bottom + window.scrollY,
    left: rect.left + window.scrollX,
    right: rect.right + window.scrollX,
    width: rect.width,
    height: rect.height,
  };
  if (!followsScroll) boxes.set(element, box);
  return box;
}

export function elementToWorldInto(element: Element, out: WorldBox): WorldBox {
  const rect = getStageBox(element);
  const top = rect.top - window.scrollY;
  const k = stageState.unit;
  out.x = (rect.left - window.scrollX + rect.width / 2 - innerWidth / 2) * k;
  out.y = -(top + rect.height / 2 - innerHeight / 2) * k;
  out.width = rect.width * k;
  out.height = rect.height * k;
  out.onScreen = top + rect.height > -40 && top < innerHeight + 40;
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
