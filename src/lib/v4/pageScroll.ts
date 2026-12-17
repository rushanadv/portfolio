export type PullDirection = -1 | 1;

export const pullConfig = {
  threshold: 0.35,
  resistance: 460,
  deltaCap: 105,
  releaseMs: 165,
  lockQuietMs: 250,
  edgePx: 4,
};

export function advancePull(
  value: number,
  delta: number,
  hasDestination: boolean,
) {
  const distance = Math.max(
    -pullConfig.deltaCap,
    Math.min(pullConfig.deltaCap, delta),
  );
  const next = Math.max(
    0,
    Math.min(
      hasDestination ? 1 : 0.2,
      value + (distance * (1 - 0.65 * value)) / pullConfig.resistance,
    ),
  );
  return {
    value: next,
    commit: hasDestination && next >= pullConfig.threshold,
  };
}

export function edgeDirection(
  y: number,
  max: number,
  direction: PullDirection,
) {
  return direction > 0 ? y >= max - pullConfig.edgePx : y <= pullConfig.edgePx;
}

export function pullLockExpired(
  settledAt: number,
  lastInput: number,
  now: number,
) {
  return settledAt > 0 && now - lastInput >= pullConfig.lockQuietMs;
}

export function wheelPixels(delta: number, mode: number, height: number) {
  return delta * (mode === 1 ? 16 : mode === 2 ? height : 1);
}

type StripInput = {
  move: (
    delta: number,
    vertical: boolean,
    key: boolean,
    touch: boolean,
  ) => boolean;
  release?: (cancelled: boolean) => void;
};
let currentStrip: StripInput | null = null;

export function bindStripInput(input: StripInput) {
  currentStrip = input;
  return () => {
    if (currentStrip === input) currentStrip = null;
  };
}

/** True when the strip owns the gesture, including while it is settling at an end. */
export function scrollStrip(
  delta: number,
  vertical: boolean,
  key = false,
  touch = false,
) {
  return currentStrip?.move(delta, vertical, key, touch) ?? vertical;
}

export function releaseStripTouch(cancelled: boolean) {
  currentStrip?.release?.(cancelled);
}

let certificateInput: ((delta: number, key: boolean) => boolean) | null = null;

export function bindCertificateInput(
  input: (delta: number, key: boolean) => boolean,
) {
  certificateInput = input;
  return () => {
    if (certificateInput === input) certificateInput = null;
  };
}

export function scrollCertificates(delta: number, key: boolean) {
  return certificateInput?.(delta, key) ?? false;
}
