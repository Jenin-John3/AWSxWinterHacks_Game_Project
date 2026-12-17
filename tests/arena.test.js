import test from "node:test";
import assert from "node:assert/strict";
import { Arena, MAX } from "../src/arena/simulation.js";
import { clear, advance, trace, GUNS, SPAWNS } from "../src/arena/map.js";
import { ArenaHost } from "../server/arena.js";
import * as ref from "../server/game.js";

test("spawn points, wall collision and shooting through cover", () => {
  for (const [x, z] of SPAWNS) assert.ok(clear(x, z));
  const a = { id: 0, x: 6, z: 1 },
    b = { id: 1, x: 6, z: -12 };
  assert.equal(trace(a, [a, b], 0, 0, 100).victim, null);
  for (let i = 0; i < 100; i++) advance(a, { yaw: 0, sx: 0, sy: 1 }, 0.05);
  assert.ok(a.z > -2.5 && clear(a.x, a.z));
  a.x = b.x = 2;
  assert.equal(trace(a, [a, b], 0, 0, 100).victim, b);
  assert.equal(trace(a, [a, b], 0, 0.65, 100).victim, null);
});
test("public players take bot seats and cannot submit their own health, position or score", () => {
  const g = new Arena(0);
  for (let i = 0; i < MAX; i++) assert.equal(g.join(0, 1), i);
  assert.equal(g.join(0), -1);
  g.leave(3, 1);
  assert.equal(g.join(1, 20), 3);
  assert.equal(g.players[3].gun, 0);
  const p = g.players[0],
    x = p.x;
  g.input(
    0,
    { seq: 1, yaw: 0, tilt: 0, sx: 400, sy: 0, score: 80, x: 100, hp: 500 },
    3000,
  );
  g.tick(3000);
  assert.ok(p.x > x && p.x - x < 1);
  assert.equal(p.hp, 100);
  assert.equal(p.score, 0);
  g.input(0, { seq: 2, yaw: NaN, tilt: 0, sx: 1, sy: 1 }, 3020);
  assert.equal(p.seq, 1);
});
test("every loadout can eliminate a rival, reload and respawn fairly", () => {
  for (const [i, gun] of GUNS.entries()) {
    const g = new Arena(0);
    g.join(0, i);
    g.join(0, 0);
    g.players.length = 2;
    const [p, q] = g.players;
    Object.assign(p, { x: 2, z: 9, yaw: 0 });
    Object.assign(q, { x: 2, z: 5 });
    for (let n = 0; n < Math.ceil(100 / gun.damage); n++)
      g.fire(p, 5000 + n * gun.cycle);
    assert.equal(p.score, 1);
    assert.ok(q.dead > 5000);
    g.tick(q.dead + 5);
    assert.equal(q.hp, 100);
    assert.equal(q.dead, 0);
    g.input(0, { seq: 1, sx: 0, sy: 0, yaw: 0, tilt: 0, reload: true }, 14500);
    g.tick(14500);
    g.tick(17000);
    assert.equal(p.mag, gun.mag);
  }
});
test("Cedar protects shielded arena opponents and enforces SMG capacity", () => {
  const h = new ArenaHost(ref);
  const peer = () => ({
    send() {},
    readyState: 1,
    close() {
      this.readyState = 3;
    },
  });
  const a = peer(),
    b = peer();
  h.add(a, 1);
  h.add(b, 0);
  try {
    const t = Date.now() + 3000;
    const [p, q] = h.game.players;
    Object.assign(p, { x: 2, z: 9, yaw: 0 });
    Object.assign(q, { x: 2, z: 6 });
    h.game.fire(p, t);
    assert.equal(q.hp, 100);
    assert.equal(q.blocks, 1);
    h.game.input(
      0,
      { seq: 1, sx: 0, sy: 0, yaw: 0, tilt: 0, reload: true },
      t + 100,
    );
    h.game.tick(t + 100);
    assert.ok(p.reload > t);
    assert.ok(h.log.audit.allow && h.log.audit.deny);
  } finally {
    h.remove(a);
    h.remove(b);
  }
});
test("the relay speeds up an active pulse cooldown without granting extra cover", () => {
  const g = new Arena(0);
  g.join(0);
  g.join(0);
  g.players.length = 2;
  const [near, far] = g.players;
  Object.assign(near, { x: 2, z: 1.3 });
  Object.assign(far, { x: 2, z: 12 });
  for (const p of g.players)
    g.input(p.id, { seq: 1, yaw: 0, tilt: 0, sx: 0, sy: 0, pulse: true }, 6000);
  g.tick(6000);
  assert.equal(near.charge, 20000);
  assert.equal(near.shield, 7250);
  for (let i = 1; i <= 40; i++) g.tick(6000 + i * 100);
  assert.equal(near.charge - 10000, 4000);
  assert.equal(far.charge - 10000, 10000);
  assert.equal(near.shield, far.shield);
});
test("stale input stops motion and held fire when the connection drops", () => {
  const g = new Arena(0);
  g.join(0);
  g.players.length = 1;
  g.input(0, { seq: 1, yaw: 0, tilt: 0, sx: 0, sy: 1, fire: true }, 3000);
  g.tick(3000);
  const { z, shots } = g.players[0];
  g.tick(3700);
  assert.equal(g.players[0].z, z);
  assert.equal(g.players[0].shots, shots);
});
test("bots navigate within the map and the next round resets", () => {
  const g = new Arena(0);
  g.join(0);
  for (let n = 0; n < 360; n++) g.tick(3000 + n * 66);
  assert.ok(g.players.some((p) => p.shots > 0));
  assert.ok(g.players.every((p) => clear(p.x, p.z)));
  g.tick(g.end + 9000);
  assert.equal(g.round, 2);
  assert.ok(g.players.every((p) => !p.score));
});

test("a target due to respawn cannot award a second elimination in the same tick", () => {
  for (const shooter of [0, 1]) {
    for (const late of [0, 25, 65]) {
      const g = new Arena(0);
      g.join(0, 2);
      g.join(0, 2);
      g.players.length = 2;
      const p = g.players[shooter],
        q = g.players[1 - shooter];
      Object.assign(p, { x: 2, z: 9, yaw: 0 });
      Object.assign(q, { x: 2, z: 6, hp: 1, lastHurt: 5000 });
      const input = { yaw: 0, tilt: 0, sx: 0, sy: 0, tap: true };
      g.input(shooter, { ...input, seq: 1 }, 5000);
      g.tick(5000);
      assert.equal(p.score, 1);
      const tick = q.dead + late;
      g.input(shooter, { ...input, seq: 2 }, tick);
      g.tick(tick);
      assert.equal(p.shots, 2);
      assert.equal(q.deaths, 1);
      assert.equal(p.score, 1);
      assert.equal(q.hp, 100);
      assert.equal(q.dead, 0);
      assert.ok(q.shield > tick);
    }
  }
});

test("arena callsigns survive round changes and stay distinct from bot names", () => {
  const g = new Arena(0);
  g.join(0, 0, "ONYX");
  g.join(0, 0, "KITE");
  const names = g.players.map((p) => p.callsign);
  assert.equal(new Set(names).size, names.length);
  g.tick(g.end + 9000);
  assert.deepEqual(
    g.snapshot(g.start).players.map((q) => q.callsign),
    names,
  );
  g.leave(0, g.start);
  assert.equal(
    new Set(g.players.map((p) => p.callsign)).size,
    g.players.length,
  );
});
