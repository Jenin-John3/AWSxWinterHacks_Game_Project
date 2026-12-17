// Local-only 50-client check. All positions are synthetic.
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import WebSocket from "ws";
import { createGameServer } from "../server/index.js";
import { unpackTargets } from "../src/ground.js";

const port = Number(process.env.WHITEOUT_LOCAL_TEST_PORT);
const server = port ? null : createGameServer();
if (server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
}
const origin = "http://127.0.0.1:" + (port || server.address().port);
const peers = [],
  delays = [];
async function until(fn, timeout = 9000) {
  const deadline = Date.now() + timeout;
  while (!fn()) {
    if (Date.now() > deadline) throw Error("Timed out: " + fn);
    await wait(25);
  }
}
async function open(id, token) {
  const socket = new WebSocket(
    origin.replace("http", "ws") + "/ground/SNQW2345",
    { origin },
  );
  const p = {
    socket,
    shots: [],
    send: (m) => socket.send(JSON.stringify(m)),
    bytes: 0,
  };
  peers[id] = p;
  socket.on("message", (data) => {
    const m = JSON.parse(data);
    assert.ok(!m.error, m.error);
    p.bytes += data.length;
    if (m.token) {
      p.token = m.token;
      p.id = m.id;
    }
    if (m.shot) {
      p.shots.push(m.shot);
      if (p.sentAt) delays.push(performance.now() - p.sentAt);
    }
    if (m.state) {
      p.state = m.state;
      p.layout = unpackTargets(
        m.layout,
        new Map(m.state.players.map((q) => [q.id, q])),
      );
      assert.ok(!data.includes("token"));
      assert.ok(!data.includes('"lat"'));
    }
  });
  await once(socket, "open");
  p.send(
    token
      ? { action: "resume", token }
      : { action: id ? "join" : "create", name: "P" + id },
  );
  await until(() => p.token);
  return p;
}
try {
  const host = await open(0);
  host.send({ action: "position", lat: 250000, lng: 1300000, accuracy: 8 });
  await Promise.all(Array.from({ length: 49 }, (_, i) => open(i + 1)));
  assert.equal(new Set(peers.map((p) => p.id)).size, 50);
  for (const p of peers) {
    p.send({
      action: "position",
      lat: 250000 + (p.id % 8),
      lng: 1300000 + Math.floor(p.id / 8),
      accuracy: 8,
    });
    p.send({ action: "ready" });
  }
  await until(
    () =>
      host.state?.players.length === 50 &&
      host.state.players.every((p) => p.ready),
  );
  host.send({ action: "start" });
  await until(() => peers.every((p) => p.state?.start));
  const target = host.layout[0];

  const reconnect = peers[49];
  reconnect.socket.terminate();
  await once(reconnect.socket, "close");
  const rejoined = await open(49, reconnect.token);
  assert.equal(rejoined.id, reconnect.id);
  await until(() => Date.now() >= host.state.start);
  host.send({
    action: "fire",
    seq: 1,
    yaw: target.yaw + 16,
    pitch: target.pitch,
    target: target.id,
    hit: true,
  });
  await until(() => host.shots.length);
  assert.equal(host.shots[0].kind, "miss");
  // Five waves with all clients firing at once. Each live player has
  // exactly one attacker, so after five waves everyone should have 15 HP.
  const byId = new Map(peers.map((p) => [p.id, p]));
  const victim = byId.get(target.id);
  const fire = (p, id, seq) => {
    const q = p.layout.find((slot) => slot.id === id);
    assert.ok(q);
    p.sentAt = performance.now();
    p.send({ action: "fire", seq, yaw: q.yaw, pitch: q.pitch, target: q.id });
  };
  const allAlive = () => host.state.players.filter((p) => p.alive);
  const started = performance.now();
  for (let n = 2; n <= 6; n++) {
    await wait(265);
    for (const p of peers) fire(p, (p.id + 1) % 50, n);
    await until(() => delays.length === (n - 1) * 50);
    assert.ok(peers.every((p) => p.shots.at(-1).kind === "hit"));
  }
  const elapsed = performance.now() - started;
  await until(() => host.state.players.every((p) => p.hp === 15));
  console.log(
    "250 accepted hits in",
    Math.round(elapsed),
    "ms. Local p95 acknowledgement",
    Math.round(delays.sort((a, b) => a - b)[237]),
    "ms.",
  );
  await wait(265);
  fire(host, target.id, 7);
  await until(() =>
    peers.every(
      (p) => p.state?.players.find((q) => q.id === victim.id)?.alive === false,
    ),
  );
  assert.ok(victim.state.players.every((p) => p.x === undefined));
  assert.equal(victim.layout.length, 0);
  assert.equal(host.state.players[0].kills, 1);
  console.log(
    "50 clients ready, one reconnect, off-axis miss, one elimination confirmed by all clients. Map hidden from victim.",
  );
  victim.send({ action: "fire", target: 0, seq: 8, yaw: 0, pitch: 0 });
  // Pair surviving players until one remains, and verify all 50 scoreboards.
  let seq = 8;
  while (allAlive().length > 1) {
    await wait(265);
    const alive = allAlive();
    for (let i = 0; i + 1 < alive.length; i += 2)
      fire(byId.get(alive[i].id), alive[i + 1].id, seq);
    seq++;
    const remaining = Math.ceil(alive.length / 2);
    await until(() =>
      peers.every(
        (p) => p.state.players.filter((q) => q.alive).length === remaining,
      ),
    );
  }
  assert.equal(victim.shots.length, 5);
  for (const p of peers) {
    assert.ok(p.state.finished);
    assert.equal(p.state.winner, 0);
    assert.equal(
      p.state.players.reduce((total, q) => total + q.kills, 0),
      49,
    );
    assert.ok(p.state.players.every((q) => q.id === 0 || q.killer != null));
    assert.ok(p.state.players.every((q) => q.x == null && q.y == null));
  }
  console.log(
    "All 50 clients agree on 49 eliminations and one winner. Host received",
    host.bytes,
    "JSON bytes in this scenario.",
  );
} finally {
  for (const p of peers) p?.socket.terminate();
  server?.close();
}
