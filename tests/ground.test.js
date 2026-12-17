import test from "node:test";
import assert from "node:assert/strict";
import * as ref from "../server/game.js";
import { Ground } from "../server/ground.js";
import {
  fix,
  offset,
  validFix,
  STALE,
  targets,
  sighted,
  orientation,
  delta,
} from "../src/ground.js";

const base = 123456789,
  pos = fix({ latitude: 12.952329, longitude: 77.598334, accuracy: 7.2 });
function lobby(count, teams = false) {
  const g = new Ground("ABC23456", ref, base, teams);
  for (let i = 0; i < count; i++) {
    const p = g.join("Player", base);
    assert.equal(p.id, i);
    assert.ok(g.position(p, { ...pos, lat: pos.lat + i }, base));
    assert.ok(g.ready(p, base));
  }
  return g;
}
test("50 players have unique seats, start together, one survivor, no late joining", () => {
  const g = lobby(50),
    p = g.players[0];
  assert.equal(g.join("Other", base), null);
  assert.equal(new Set(g.players.map((q) => q.name)).size, 50);
  assert.equal(g.start(g.players[1], base), false);
  assert.equal(g.snapshot(base).players[2].x, undefined);
  assert.ok(g.start(p, base));
  const snapshot = g.snapshot(g.r.start);
  assert.equal(snapshot.players.length, 50);
  assert.ok(
    snapshot.players.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)),
  );
  assert.ok(!JSON.stringify(snapshot).includes('"lat"'));
  let now = g.r.start,
    seq = 0;
  for (let id = 1; id < 50; id++) {
    const q = g.r.players[id];
    for (let i = 0; i < 6; i++) {
      for (const player of [p, q]) g.position(player, pos, now);
      if (p.reloadAt) now = p.reloadAt;
      const result = g.shot(p, { seq: ++seq }, now, () => q);
      assert.equal(result.kind, "hit");
      now += 250;
    }
    assert.equal(q.alive, false);
    assert.equal(g.join("New", now), null);
    assert.equal(p.score, id);
    assert.equal(q.killer, p.id);
  }
  assert.equal(g.winner, 0);
  assert.equal(g.finished, true);
  assert.equal(g.events.length, 49);
  assert.ok(g.snapshot(now).players.every((q) => q.x === undefined));
  assert.equal(
    g.shot(p, { seq: 999 }, now, () => p),
    undefined,
  );
});
test("teams, one life, no friendly fire, repeated shots or double credit", () => {
  const g = lobby(4, true),
    [a, b, c, d] = g.players;
  assert.deepEqual(
    g.players.map((p) => p.team),
    [0, 1, 0, 1],
  );
  g.start(a, base);
  let t = g.r.start;
  assert.equal(g.shot(a, { seq: 1 }, t, () => c).kind, "miss");
  assert.equal(c.hp, 100);
  assert.equal(
    g.shot(a, { seq: 1 }, t + 250, () => b),
    undefined,
  );
  b.hp = 1;
  assert.equal(g.shot(a, { seq: 2 }, t + 250, () => b).hp, 0);
  assert.equal(g.shot(c, { seq: 1 }, t + 250, () => b).kind, "miss");
  assert.equal(
    g.shot(b, { seq: 1 }, t + 250, () => c),
    undefined,
  );
  assert.equal(a.score, 1);
  assert.equal(c.score, 0);
  assert.equal(g.finished, undefined);
  g.exit(d, t + 500);
  assert.equal(g.winner, 0);
  assert.equal(g.events.length, 2);
});
test("map data is bounded, ages out, and a disconnect drops one player only", () => {
  const g = lobby(4),
    [a, b, c, d] = g.players;
  assert.equal(validFix({ ...pos, accuracy: 51 }), false);
  assert.equal(validFix({ ...pos, lat: NaN }), false);
  assert.equal(g.position(c, { ...pos, lng: pos.lng + 1000 }, base), false);
  assert.ok(offset(pos, { ...pos, lng: pos.lng + 1 }).x > 0);
  g.start(a, base);
  b.online = false;
  b.dropped = base;
  g.tick(base + STALE);
  assert.ok(b.alive);
  assert.equal(g.snapshot(base + STALE).players[1].x, undefined);
  g.tick(base + 25001);
  assert.equal(b.alive, false);
  assert.ok(!g.finished);
  g.position(c, pos, base + 40000);
  g.position(a, pos, base + 40000);
  g.tick(base + 46000);
  assert.equal(d.alive, false);
  assert.equal(a.score, 0);
  assert.ok(!g.finished);
  g.exit(c, base + 48000);
  assert.equal(g.winner, a.id);
});

test("the last devices timing out together draw without crediting a kill", () => {
  const g = lobby(3);
  g.start(g.players[0], base);
  g.tick(base + 45000);
  assert.equal(g.finished, true);
  assert.equal(g.winner, null);
  assert.ok(
    g.players.every(
      (p) => !p.alive && !p.score && !p.targets && p.x === undefined,
    ),
  );
  assert.equal(g.events.length, 3);
});
test("a host leaving the lobby passes control without reassigning an ID", () => {
  const g = lobby(3),
    [a, b, c] = g.players;
  g.exit(a, base + 1);
  const d = g.join("Another", base + 2);
  assert.equal(g.host, b.id);
  assert.equal(d.id, 3);
  assert.ok(!g.start(a, base + 3));
  assert.equal(g.position(d, pos, base + 4), true);
  assert.ok(g.ready(d, base + 5));
  assert.ok(g.start(b, base + 6));
  g.exit(c, base + 7);
  assert.deepEqual(
    g.players.map((p) => p.id),
    [1, 2, 3],
  );
});
test("every rival in the same GPS cell or bearing has a distinct aim point", () => {
  const g = lobby(50);
  g.start(g.players[0], base);
  const state = g.snapshot(g.r.start);
  for (const y of [0, 35]) {
    state.players.forEach((p) =>
      Object.assign(p, { x: 0, y: p.id === 0 ? 0 : y }),
    );
    const slots = targets(state, 0);
    assert.equal(slots.length, 49);
    for (const q of slots) {
      assert.equal(sighted(slots, q.yaw, q.pitch), q);
      assert.ok(Math.abs(q.pitch) <= 12 && Math.abs(q.yaw) <= 180);
    }
    assert.equal(sighted(slots, NaN, 0), undefined);
    assert.equal(sighted(slots, null, 0), undefined);
    assert.equal(sighted(slots, 10, 91), undefined);
    assert.equal(sighted(slots, 361, 0), undefined);
  }
  state.players[3].alive = false;
  delete state.players[4].x;
  state.players[5].team = 1;
  state.teams = true;
  assert.deepEqual(
    targets(state, 0).map((p) => p.id),
    [5],
  );
  assert.equal(targets(state, 3).length, 0);
  assert.equal(targets(state, 4).length, 0);
});
test("rear camera points north in portrait and either horizontal grip", () => {
  for (const [alpha, beta, gamma] of [
    [0, 90, 0],
    [90, 0, -90],
    [270, 0, 90],
  ]) {
    const dir = orientation({ alpha, beta, gamma, absolute: true });
    assert.ok(Math.abs(dir.yaw) < 1e-5);
    assert.ok(Math.abs(dir.pitch) < 1e-5);
    assert.ok(dir.absolute);
  }
  assert.equal(orientation({ alpha: null, beta: 0, gamma: 0 }), undefined);
  assert.equal(orientation({ alpha: 0, beta: 0, gamma: 0 }), undefined);
  assert.equal(
    orientation({ alpha: 0, beta: 90, gamma: 0, webkitCompassHeading: 90 }).yaw,
    90,
  );
  assert.equal(delta(-179 - 179), 2);
  assert.equal(delta(179 - -179), -2);
});
test("a pulse blocks hits and a miss still spends ammo", () => {
  const g = lobby(2),
    [a, b] = g.players;
  g.start(a, base);
  const t = g.r.start;
  b.shieldEnd = t + 1500;
  assert.equal(g.shot(a, { seq: 1 }, t, () => b).kind, "block");
  assert.equal(
    g.shot(a, { seq: 2 }, t + 50, () => b),
    undefined,
  );
  assert.equal(g.shot(a, { seq: 3 }, t + 250, () => undefined).kind, "miss");
  assert.equal(a.ammo, 22);
  assert.equal(b.hp, 100);
  assert.equal(g.shot(a, { seq: 4 }, t + 1600, () => b).hp, 83);
});

test("identical bearings stay in their slots after a rival is eliminated", () => {
  const g = lobby(50);
  g.start(g.players[0], base);
  const state = g.snapshot(g.r.start);
  const before = targets(state, 0);
  state.players[1].alive = false;
  const after = targets(state, 0, before);
  assert.equal(after.length, 48);
  assert.deepEqual(after, before.slice(1));
  assert.equal(sighted(after, before[0].yaw, before[0].pitch), undefined);
});

test("a stale lobby cannot crown a winner or start after its deadline", () => {
  const g = lobby(1),
    p = g.players[0];
  g.tick(g.deadline);
  assert.equal(g.winner, null);
  assert.equal(g.finished, true);
  assert.equal(g.origin, null);
  assert.equal(g.join("Late", g.deadline), null);
  assert.equal(g.ready(p, g.deadline), false);
});
test("losing GPS prevents firing before the 45 second forfeit", () => {
  const g = lobby(2),
    [a, b] = g.players;
  g.start(a, base);
  g.position(b, pos, base + 19000);
  assert.equal(
    g.shot(a, { seq: 1 }, base + STALE, () => b),
    undefined,
  );
  assert.equal(g.shot(b, { seq: 1 }, base + STALE, () => a).kind, "miss");
  assert.ok(a.alive);
  assert.ok(g.position(a, pos, base + STALE + 1));
  assert.equal(g.shot(a, { seq: 2 }, base + STALE + 1, () => b).kind, "hit");
  g.position(b, pos, base + 59000);
  g.tick(base + 66000);
  assert.equal(g.winner, b.id);
  assert.equal(b.score, 0);
});
