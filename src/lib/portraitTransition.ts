export const portraitTransition = {
  progress: 0,
  assembly: 1,
  landingAt: -Infinity,
  enabled: false,
  terrain: false,
  velocity: 0,
};

export function contourEase(progress: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}
