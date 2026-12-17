import assert from "node:assert/strict";
import {
  advanceStripSpring,
  centeredStripOffset,
  releasedStripOffset,
  stripTouchAxis,
} from "../src/lib/v4/stripMotion.ts";

const stride = 5;
const count = 8;
assert.equal(centeredStripOffset(-8, stride, count), 0);
assert.equal(centeredStripOffset(500, stride, count), 35);
assert.equal(centeredStripOffset(16.7, stride, count), 15);
assert.equal(releasedStripOffset(14, 32, stride, count), 20);
assert.equal(releasedStripOffset(0.3, -500, stride, count), 0);
assert.equal(releasedStripOffset(34, 500, stride, count), 35);
assert.equal(stripTouchAxis(4, 5), undefined);
assert.equal(stripTouchAxis(6, 22), "y");
assert.equal(stripTouchAxis(33, 32), "x");
assert.equal(stripTouchAxis(32, 14), "x");

for (const refresh of [30, 60, 120]) {
  const strip = { scrollOffset: 4.3, targetOffset: 15, velocity: 13 };
  for (let i = 0; i < refresh; i++) {
    advanceStripSpring(strip, 1 / refresh, stride, count, true);
    assert.ok(strip.scrollOffset >= 0 && strip.scrollOffset <= 35);
  }
  assert.equal(strip.scrollOffset, 15);
  assert.equal(strip.velocity, 0);
}
console.log(
  "Strip centres exactly, clamps its endpoints, projects a flick and locks the touch axis.",
);
