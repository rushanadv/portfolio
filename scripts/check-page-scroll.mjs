import assert from "node:assert/strict";
import {
  advancePull,
  edgeDirection,
  pullLockExpired,
  wheelPixels,
} from "../src/lib/v4/pageScroll.ts";

let pull = advancePull(0, 96, true);
assert.equal(pull.commit, false);
assert.equal(advancePull(pull.value, -96, true).commit, false);
pull = advancePull(pull.value, 96, true);
if (!pull.commit) pull = advancePull(pull.value, 96, true);
assert.equal(pull.commit, true);
assert.equal(advancePull(0, 1200, true).commit, false);
assert.equal(advancePull(advancePull(0, 80, true).value, -105, true).value, 0);
let terminal = 0;
for (let i = 0; i < 12; i++) {
  const step = advancePull(terminal, 105, false);
  assert.equal(step.commit, false);
  terminal = step.value;
}
assert.equal(terminal, 0.2);
assert.equal(edgeDirection(100, 105, 1), false);
assert.equal(edgeDirection(103, 105, 1), true);
assert.equal(edgeDirection(3, 100, -1), true);
assert.equal(edgeDirection(0, 0, 1), true);
assert.equal(pullLockExpired(0, 0, 1500), false);
assert.equal(pullLockExpired(450, 470, 700), false);
assert.equal(pullLockExpired(450, 470, 720), true);
assert.equal(pullLockExpired(450, 1440, 1450), false);
assert.equal(wheelPixels(3, 1, 900), 48);
console.log(
  "Page pull resistance, reversing, edges, terminal rubber-band and inertia lock passed.",
);
