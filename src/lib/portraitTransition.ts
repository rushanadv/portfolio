export const portraitTransition = {
  progress: 0,
  assembly: 1,
  landingAt: -Infinity,
  enabled: false,
  targetX: -0.5,
  targetY: 0.4,
  velocity: 0,
};

export const portraitHandoff = (
  smooth: (x: number, lo: number, hi: number) => number,
) =>
  smooth(portraitTransition.progress, 0.15, 0.178) +
  (1 - smooth(portraitTransition.assembly, 0.91, 1));
