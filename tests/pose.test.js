import { project, onTarget } from "../src/pose.js";
import test from "node:test";
import assert from "node:assert/strict";
const pose = Array.from({ length: 33 }, () => ({
  x: 0.5,
  y: 0.5,
  visibility: 0,
}));
for (const [i, x, y] of [
  [11, 0.42, 0.35],
  [12, 0.58, 0.35],
  [23, 0.47, 0.69],
  [24, 0.61, 0.69],
])
  pose[i] = { x, y, visibility: 0.98 };
test("object-fit crop, zoom, mirror and orientation preserve center aim", () => {
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [1920, 1080],
  ])
    for (const mirror of [true, false])
      for (const zoom of [1, 1.45]) {
        const t = project([pose], 1280, 720, w, h, zoom, mirror);
        assert.ok(onTarget(t, w / 2, h / 2));
        assert.ok(!onTarget(t, w / 2, 0));
        assert.ok(!onTarget([...t, ...t], w / 2, h / 2));
      }
});
test("invisible shoulders, empty frames and shots outside torso miss", () => {
  assert.ok(!onTarget([], 300, 200));
  assert.ok(!onTarget(project([pose], 640, 480, 640, 480), 40, 200));
  const copy = structuredClone(pose);
  copy[11].visibility = 0.1;
  assert.equal(project([copy], 640, 480, 640, 480).length, 0);
});
