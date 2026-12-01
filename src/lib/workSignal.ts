export const workSignal = {
  index: -1,
  tunnel: 0,
  lock: 0,
  wipe: 0,
  held: -1,
  hovered: -1,
  tiltX: 0,
  tiltY: 0,
  velocity: 0,
};

export function resetWorkSignal() {
  Object.assign(workSignal, {
    index: -1,
    tunnel: 0,
    lock: 0,
    wipe: 0,
    held: -1,
    hovered: -1,
    tiltX: 0,
    tiltY: 0,
    velocity: 0,
  });
}

export const projectFrame = (compact: boolean) =>
  compact
    ? ([0.07, 0.49, 0.86, 0.35] as const)
    : ([0.43, 0.18, 0.52, 0.64] as const);
