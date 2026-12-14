// The DOM owns scroll and pointer input, while the existing canvas owns projection.
export const terrainSignal = {
  progress: 0,
  measure: true,
  plot: null as HTMLElement | null,
  tooltip: null as HTMLElement | null,
  pointerX: -1,
  pointerY: -1,
  hovered: -1,
  pulse: 0,
  frame: { ready: false, left: 0, bottom: 0, width: 0, height: 0 },
};
