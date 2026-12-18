import { test } from "node:test";
import assert from "node:assert/strict";
import { waves } from "../src/survival-game.js";

test("survival spawns in front, advances, warns, shoots back and stops at death", () => {
  const { game: g, step, shoot } = waves(() => 0.25);
  step(1, 1);
  step(701, 1);
  const b = g.bots[0];
  assert.equal(b.bearing, 1);
  step(1000, 1);
  assert.ok(b.range < 7);
  assert.equal(g.hp, 100);
  step(b.fireAt - g.time - 1, 1);
  assert.equal(g.hp, 100);
  step(1, 1);
  assert.equal(g.hp, 90);
  for (let i = 0; i < 500; i++) step(80, 1);
  assert.equal(g.hp, 0);
  const t = g.time;
  step(100, 1);
  assert.equal(g.time, t);
  assert.equal(shoot(b), false);
});
test("three hits per bot, no extra kills, clear wave and reload", () => {
  const { game: g, step, shoot, reload } = waves(() => 0.2);
  step(1, 0);
  step(701, 0);
  for (let i = 0; i < 2; i++) {
    const bot = g.bots[0];
    for (let n = 0; n < 3; n++) {
      assert.ok(shoot(bot));
      assert.equal(shoot(bot), false);
      step(181, 0);
    }
    shoot(bot);
    assert.equal(g.kills, i + 1);
    step(3000, 0);
  }
  assert.equal(g.wave, 2);
  assert.equal(g.ammo, 16);
  reload();
  assert.equal(shoot(), false);
  step(1350, 0);
  assert.equal(g.ammo, 24);
});
test("survival limits active rigs even in later waves", () => {
  const { game: g, step } = waves(() => 0.6);
  g.wave = 10;
  for (let i = 0; i < 160; i++) {
    step(50, 0);
    assert.ok(g.bots.length <= 3);
  }
  assert.equal(g.bots.length, 3);
});
