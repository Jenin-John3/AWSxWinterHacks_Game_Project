// Reproduce a pair of phones losing coverage for longer than the host's
// hibernation delay. Exercise our own ephemeral room, without using a camera.
import WebSocket from "ws";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { randomInt } from "node:crypto";
import assert from "node:assert/strict";
import { createGameServer } from "../server/index.js";

const local = process.env.WHITEOUT_URL ? null : createGameServer();
if (local) {
  local.listen(0, "127.0.0.1");
  await once(local, "listening");
}
const origin = new URL(
  process.env.WHITEOUT_URL ?? "http://127.0.0.1:" + local.address().port,
).origin;
const url = new URL("/match", process.env.WHITEOUT_MATCH_URL || origin);
url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
let code = Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join(
  "",
);
const clients = [];
async function connect() {
  url.searchParams.set("room", code);
  const ws = new WebSocket(url, { origin, handshakeTimeout: 9500 });
  clients.push(ws);
  let queue = [],
    pending = [];
  ws.on("message", (data) => {
    const parsed = JSON.parse(data);
    if (pending.length) pending.shift()(parsed);
    else queue.push(parsed);
  });
  ws.on("error", () => {});
  await once(ws, "open");
  return {
    send: (msg) => ws.send(JSON.stringify(msg)),
    async read() {
      const packet = queue.length
        ? queue.shift()
        : await new Promise((resolve, reject) => {
            const timer = setTimeout(
              () => reject(Error("Missing response")),
              7500,
            );
            pending.push((m) => {
              clearTimeout(timer);
              resolve(m);
            });
          });
      if (packet.error) throw Error(packet.error);
      return packet;
    },
    drop: async () => {
      const done = once(ws, "close");
      if (process.argv.includes("--abrupt")) ws.terminate();
      else ws.close();
      await done;
    },
  };
}
try {
  const a = await connect();
  a.send({ action: "create", mode: "duel" });
  const one = await a.read();
  code = one.code;
  await a.read();
  const b = await connect();
  b.send({ action: "join", code });
  const two = await b.read();
  await b.read();
  await a.read();
  a.send({ action: "ready" });
  await a.read();
  await b.read();
  b.send({ action: "ready" });
  const round = await a.read();
  await b.read();
  assert.ok(round.state.start > round.now);
  await wait(3450);
  a.send({ action: "fire", hit: true });
  const shot = await a.read();
  await b.read();
  assert.equal(shot.state.players[0].ammo, 23);
  assert.equal(shot.state.players[1].hp, 83);
  const disconnect = Date.now();
  await Promise.all([a.drop(), b.drop()]);
  assert.ok(Date.now() - disconnect < 8000, "Close handshake took too long.");
  console.log("Both connections dropped mid-duel. Waiting 13 seconds.");
  await wait(13000);
  const c = await connect();
  c.send({ action: "resume", token: one.token, code });
  assert.ok((await c.read()).token === one.token, "Host seat changed.");
  const half = await c.read();
  assert.deepEqual(half.online, [true, false]);
  const d = await connect();
  d.send({ action: "resume", token: two.token, code });
  assert.ok((await d.read()).token === two.token, "Guest seat changed.");
  for (const peer of [c, d]) {
    const restored = await peer.read();
    assert.deepEqual(restored.online, [true, true]);
    assert.equal(restored.state.start, round.state.start);
    assert.deepEqual(restored.state.players, shot.state.players);
    assert.equal(restored.state.audit.allow, shot.state.audit.allow);
    assert.ok(
      !JSON.stringify(restored).includes(one.token) &&
        !JSON.stringify(restored).includes(two.token),
      "Resume credential exposed",
    );
  }
  d.send({ action: "pulse" });
  assert.equal((await c.read()).event.action, "pulse");
  await d.read();
  c.send({ action: "leave" });
  console.log(
    "Both seats reconnected. Original health, ammo, clock and Cedar count preserved. Pulse accepted.",
  );
} finally {
  for (const ws of clients) ws.terminate();
  local?.close();
}
