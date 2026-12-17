import test from "node:test";
import assert from "node:assert/strict";
import { act, authorize, room, engine } from "../server/game.js";
import { rules as R, phase } from "../src/rules.js";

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
test("defense, grace, cooldown, ammo and reload run on server time", () => {
  const r = duel(),
    t = r.start;
  act(r, 1, "shield", t);
  assert.equal(act(r, 0, "fire", t, true).hit, "block");
  assert.equal(r.players[1].blocks, 1);
  assert.equal(act(r, 1, "shield", t + 1), null);
  assert.equal(act(r, 0, "fire", t + 1, true), null);
  assert.equal(act(r, 0, "fire", t + 2000, true).hit, "tag");
  assert.equal(act(r, 0, "fire", t + 2500, true).hit, "grace");
  for (let i = 0; i < 3; i++)
    assert.equal(act(r, 0, "fire", t + 3000 + 500 * i, false).hit, "miss");
  assert.equal(act(r, 0, "fire", t + 4500, true), null);
  assert.equal(act(r, 0, "fire", t + 4000 + R.reload, true).hit, "tag");
  assert.equal(r.players[0].ammo, R.clip - 1);
  assert.equal(r.players[0].score, 2);
  assert.ok(r.audit.deny > 0);
});
test("first to ten ends duel, both players must opt into rematch", () => {
  const r = duel();
  let t = r.start;
  for (let i = 0; i < R.goal; i++, t += 2000) act(r, 0, "fire", t, true);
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
  assert.equal(act(r, 0, "shield", r.start), null);
  assert.equal(act(r, 0, "fire", r.end, true), null);
});
