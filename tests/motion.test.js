import { test } from "node:test";
import assert from "node:assert/strict";
import { smoothHeading, weaponMotion } from "../src/motion.js";
import { delta } from "../src/ground.js";

test("AR aim follows the shortest arc through compass north", () => {
  const turn = smoothHeading(179, -179, 16);
  assert.ok(delta(turn - 179) > 0 && delta(turn - 179) < 2);
  assert.ok(Math.abs(delta(smoothHeading(-179, 179, 16) + turn)) < 1e-8);
});

test("AR aim damps jitter but follows a deliberate turn in a few frames", () => {
  assert.ok(smoothHeading(0, 0.1, 16) < 0.04);
  for (const hz of [30, 60, 90, 120]) {
    let yaw = 0;
    for (let t = 0; t < 65; t += 1000 / hz)
      yaw = smoothHeading(yaw, 42, 1000 / hz);
    assert.ok(Math.abs(yaw - 42) < 0.5);
  }
});

test("weapon response is bounded, recovers at rest and resets after suspension", () => {
  const step = weaponMotion();
  assert.deepEqual(step(179, 0, 16), { turn: 0, rise: 0 });
  const out = step(-179, 8, 16);
  assert.ok(out.turn > 0 && out.turn < 0.25 && out.rise > 0 && out.rise < 1);
  for (let i = 0; i < 30; i++) step(-179, 8, 16);
  assert.ok(step(-179, 8, 16).rise < 0.001);
  assert.deepEqual(step(88, -15, 200), { turn: 0, rise: 0 });
});
