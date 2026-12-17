export const stripMotion = {
  snapDelayMs: 112,
  settleDistance: 0.001,
  settleSpeed: 0.008,
  wheelSpring: 13,
  snapSpring: 17,
  touchThrowSeconds: 0.16,
};

export function clampStripOffset(
  offset: number,
  stride: number,
  count: number,
) {
  return Math.max(0, Math.min(Math.max(0, count - 1) * stride, offset));
}

export function centeredStripOffset(
  offset: number,
  stride: number,
  count: number,
) {
  return clampStripOffset(Math.round(offset / stride) * stride, stride, count);
}

export function releasedStripOffset(
  offset: number,
  velocity: number,
  stride: number,
  count: number,
) {
  const glide = Math.max(
    -1.15 * stride,
    Math.min(1.15 * stride, velocity * stripMotion.touchThrowSeconds),
  );
  return centeredStripOffset(offset + glide, stride, count);
}

/** Damped solution evaluated at dt rather than an integration step tied to refresh rate. */
export function advanceStripSpring(
  strip: { scrollOffset: number; targetOffset: number; velocity: number },
  dt: number,
  stride: number,
  count: number,
  snapping: boolean,
) {
  const omega = snapping ? stripMotion.snapSpring : stripMotion.wheelSpring;
  const displacement = strip.scrollOffset - strip.targetOffset;
  const drag = strip.velocity + omega * displacement;
  const decay = Math.exp(-omega * dt);
  const offset = (displacement + drag * dt) * decay;
  const speed = (strip.velocity - omega * drag * dt) * decay;

  if (
    Math.abs(offset) < stride * stripMotion.settleDistance &&
    Math.abs(speed) < stride * stripMotion.settleSpeed
  ) {
    strip.scrollOffset = strip.targetOffset;
    strip.velocity = 0;
    return;
  }

  const next = strip.targetOffset + offset;
  strip.scrollOffset = clampStripOffset(next, stride, count);
  strip.velocity = strip.scrollOffset === next ? speed : 0;
}

export function stripTouchAxis(x: number, y: number) {
  const dx = Math.abs(x);
  const dy = Math.abs(y);
  if (Math.max(dx, dy) < 10) return;
  if (dy >= dx * 1.6) return "y";
  if (dx >= dy * 1.08 || Math.max(dx, dy) >= 24) return "x";
}
