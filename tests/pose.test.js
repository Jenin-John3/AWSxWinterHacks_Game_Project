import { project, onTarget, VestTracker } from "../src/pose.js";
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

const group = [
  { name: "Zero" },
  { name: "One", immune: 1200 },
  { name: "Two" },
  { name: "Me" },
];
function vests(...positions) {
  return project(
    positions.map((x) => pose.map((p) => ({ ...p, x: p.x + x - 0.5 }))),
    1000,
    600,
    1000,
    600,
  );
}
test("individual vests keep their seat on detection reordering and lose it on ambiguity", () => {
  const v = new VestTracker();
  const frame = (t, ...positions) => {
    const people = vests(...positions);
    v.update(people, group, 3, 1000, t);
    return people;
  };
  frame(0, 0.2, 0.5, 0.8);
  for (const x of [200, 500, 800]) v.assign(x, 295);
  const sorted = frame(50, 0.8, 0.2, 0.5);
  assert.deepEqual(
    sorted.map((p) => p.id),
    [2, 0, 1],
  );
  assert.deepEqual(
    sorted.map((p) => p.down),
    [false, false, true],
  );
  v.assign(200, 295);
  assert.deepEqual(
    frame(100, 0.2, 0.5, 0.8).map((p) => p.id),
    [1, 0, 2],
  );
  assert.deepEqual(
    frame(180, 0.17, 0.23, 0.8).map((p) => p.id),
    [undefined, undefined, 2],
  );
  assert.deepEqual(
    frame(1200, 0.8).map((p) => p.id),
    [undefined],
  );
});
test("a duel identifies a single rival automatically and suppresses ambiguous frames", () => {
  const v = new VestTracker();
  const single = vests(0.5),
    multiple = vests(0.38, 0.62);
  v.update(single, group.slice(0, 2), 0, 1000, 0);
  assert.equal(single[0].id, 1);
  assert.ok(single[0].down);
  v.update(multiple, group.slice(0, 2), 0, 1000, 50);
  assert.ok(multiple.every((p) => p.id === undefined));
  v.update(single, group.slice(0, 2), 0, 1300, 100);
  assert.equal(single[0].down, false);
});
