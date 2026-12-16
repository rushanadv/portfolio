import { Vector2 } from "three";
import type { V4Section } from "@/lib/v4/store";

export const cameraZ = 20;

export type Station =
  "orbit" | "block" | "spine" | "cluster" | "hang" | "scatter";

/** Which form the sculpture takes for each section. */
export function stationFor(section: V4Section, mobile = false): Station {
  if (section === "hero") return "orbit";
  if (section === "about") return "block";
  if (mobile) return "scatter";
  if (section === "work") return "spine";
  if (section === "capabilities") return "cluster";
  if (section === "contact") return "hang";
  return "scatter";
}

/** Shared per-frame facts between the stage components (never React state). */
export const stageState = {
  /** True while the sculpture is drawn (formed or in flight). */
  glassBusy: true,
  /** The station the sculpture is at (or flying to). */
  station: null as Station | null,
  /** True while the portrait plane is on screen. */
  portraitVisible: true,
  /** Size of the visible plane at z = 0, in world units. */
  view: new Vector2(1, 1),
  /** World units per CSS pixel at z = 0. */
  unit: 1,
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
