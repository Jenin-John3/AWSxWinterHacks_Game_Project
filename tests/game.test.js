import test from "node:test";
import assert from "node:assert/strict";
import { act, authorize, room, engine } from "../server/game.js";
import { rules as R, phase, weather } from "../src/rules.js";

function duel() {
  const r = room("ABC123", "duel");
  act(r, 0, "ready", 1);
  assert.equal(r.start, 0);
  assert.ok(act(r, 1, "join", 2));
  act(r, 1, "ready", 3);
  return r;
}
test(engine + " checks membership, capacity, phase and action scope", () => {
  const r = duel();
  assert.equal(act(r, 2, "join", 4), null);
  assert.equal(act(r, 0, "fire", 4, true), null);
  assert.equal(act(r, 2, "fire", r.start, true), null);
  assert.equal(act(r, 0, "tag", r.start, true), null);
  assert.equal(authorize(r, 0, "unlisted", r.start), false);
  assert.equal(r.players[0].score, 0);
});
test("thermal pulse blocks the opening volley and cannot be spammed", () => {
  const r = duel(),
    t = r.start;
  act(r, 1, "pulse", t);
  assert.equal(act(r, 0, "fire", t, true).hit, "block");
  assert.equal(r.players[1].blocks, 1);
  assert.equal(r.audit.block.at, t);
  assert.ok(r.audit.block.shield && r.audit.block.guard && r.audit.block.shot);
  assert.equal(act(r, 1, "pulse", t + 1), null);
  assert.equal(act(r, 0, "fire", t + 1, true), null);
  assert.equal(act(r, 0, "fire", t + 2000, true).hit, "tag");
  assert.equal(r.players[1].hp, 83);
  assert.equal(r.players[1].thermalEnd, t + R.thermal);
});
test("a blocked shot survives the rolling decision list and stays within the restore size", () => {
  const r = duel(),
    t = r.start;
  act(r, 1, "pulse", t);
  act(r, 0, "fire", t, true);
  for (let n = 1; n <= 10; n++) act(r, 0, "fire", t + 170 * n, false);
  assert.equal(r.audit.block.at, t);
  assert.equal(r.audit.recent.length, 8);
  const saved = {
    ...r,
    audit: { ...r.audit, recent: r.audit.recent.slice(0, 4) },
  };
  const attachment = {
    seat: 0,
    state: {
      tokens: ["a".repeat(36), "b".repeat(36)],
      expires: Date.now(),
      r: saved,
    },
  };
  assert.ok(Buffer.byteLength(JSON.stringify(attachment)) < 1800);
});
test("automatic and tactical reloads use referee time", () => {
  const r = duel(),
    t = r.start;
  for (let i = 0; i < R.clip; i++)
    assert.equal(act(r, 0, "fire", t + 150 * i, false).hit, "miss");
  const next = r.players[0].reloadAt;
  assert.equal(act(r, 0, "fire", next - 1, true), null);
  assert.equal(act(r, 0, "fire", next, true).hit, "tag");
  assert.equal(r.players[0].ammo, R.clip - 1);
  assert.ok(act(r, 0, "reload", next + 1));
  assert.equal(act(r, 0, "reload", next + 2), null);
  assert.ok(r.audit.deny > 0);
});
test("respawn protects both sides, first to three wins, both must opt into rematch", () => {
  const r = duel();
  let t = r.start;
  for (let i = 0; i < R.goal; i++) {
    for (let j = 0; j < 6; j++, t += 150) act(r, 0, "fire", t, true);
    assert.equal(r.players[0].score, i + 1);
    assert.equal(act(r, 1, "fire", t, true), null);
    if (i < 2) assert.equal(act(r, 0, "fire", t, true).hit, "grace");
    t += R.respawn;
  }
  assert.equal(phase(r, t), "end");
  assert.equal(act(r, 1, "fire", t, true), null);
  act(r, 0, "rematch", t);
  assert.equal(r.round, 1);
  act(r, 1, "rematch", t + 1);
  assert.equal(r.round, 2);
  assert.equal(r.players[0].score, 0);
  assert.equal(phase(r, t + 2), "countdown");
});
test("solo has a deadline and cannot be joined", () => {
  const r = room("TEST01", "solo");
  assert.equal(act(r, 1, "join", 1), null);
  act(r, 0, "ready", 2);
  assert.equal(act(r, 0, "fire", r.end, true), null);
});
test("storm gives warning, covers the arena and clears", () => {
  assert.equal(weather(8200).warning, true);
  assert.equal(weather(12000).intensity, 1);
  assert.equal(weather(17800).intensity, 0);
  assert.deepEqual(weather(12000), weather(30000));
});

test("AR seats uniquely identify opponents and concurrent last hits give one elimination", () => {
  const r = room("TEST23", "duel", { size: 4, name: "Asha" });
  for (let i = 1; i < 4; i++)
    assert.ok(
      act(r, i, "join", 1, false, undefined, ["", "asha", "Ravi", "Dev"][i]),
    );
  assert.equal(r.players[1].name, "asha-2");
  assert.equal(act(r, 4, "join", 2), null);
  for (let i = 0; i < 4; i++) {
    assert.equal(r.start, 0);
    act(r, i, "ready", 10);
  }
  let t = r.start;
  for (const target of [0, -1, 8, undefined, 1.5]) {
    assert.equal(act(r, 0, "fire", t, true, target).hit, "miss");
    t += 150;
  }
  assert.ok(act(r, 2, "pulse", t));
  assert.equal(act(r, 0, "fire", t, true, 2).hit, "block");
  assert.ok(r.audit.block.shield);
  t += 1400;
  for (let i = 0; i < 5; i++, t += 150) act(r, 0, "fire", t, true, 2);
  const hit = act(r, 3, "fire", t, true, 2);
  assert.equal(hit.hit, "down");
  assert.equal(hit.target, 2);
  assert.equal(r.players[2].killer, 3);
  assert.equal(act(r, 0, "fire", t, true, 2).hit, "grace");
  assert.equal(act(r, 2, "fire", t, true, 1), null);
  assert.equal(act(r, 1, "fire", t, true, 0).hit, "tag");
  assert.deepEqual(
    r.players.map((q) => q.score),
    [0, 0, 0, 1],
  );
  assert.equal(act(r, 2, "fire", t + R.respawn, true, 3).hit, "tag");
  const names = r.players.map((q) => q.name);
  const end = r.end;
  for (let i = 0; i < 4; i++) act(r, i, "rematch", end + 1);
  assert.equal(r.round, 2);
  assert.deepEqual(
    r.players.map((q) => q.name),
    names,
  );
  assert.ok(r.players.every((q) => !q.score && q.killer === undefined));
});
