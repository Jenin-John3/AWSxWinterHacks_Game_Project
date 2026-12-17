import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { once } from "node:events";
import { createGameServer } from "../server/index.js";

test("independent connections pair, reject strangers and reconnect with private token", async (t) => {
  const svc = createGameServer();
  svc.listen(0, "127.0.0.1");
  await once(svc, "listening");
  const host = "127.0.0.1:" + svc.address().port;
  const clients = [];
  t.after(() => {
    clients.forEach((c) => c.terminate());
    svc.close();
  });
  async function connect() {
    const ws = new WebSocket("ws://" + host + "/match", {
      origin: "http://" + host,
    });
    clients.push(ws);
    const pending = [],
      queue = [];
    ws.on("message", (v) => {
      const m = JSON.parse(v);
      if (pending.length) pending.shift()(m);
      else queue.push(m);
    });
    await once(ws, "open");
    return {
      send: (m) => ws.send(JSON.stringify(m)),
      read: () =>
        queue.length
          ? queue.shift()
          : new Promise((resolve) => pending.push(resolve)),
      close: () => ws.terminate(),
    };
  }
  const a = await connect(),
    b = await connect(),
    c = await connect();
  a.send({ action: "create", mode: "duel" });
  const { token, code } = await a.read();
  assert.equal((await a.read()).seat, 0);
  b.send({ action: "join", code });
  const secret = await b.read();
  assert.notEqual(secret.token, token);
  assert.equal((await b.read()).seat, 1);
  assert.ok(!JSON.stringify(await a.read()).includes(secret.token));
  c.send({ action: "join", code });
  assert.match((await c.read()).error, /full/);
  c.send({ action: "resume", code, token: "guessed" });
  assert.match((await c.read()).error, /expired/);
  a.send({ action: "ready" });
  await a.read();
  await b.read();
  b.close();
  assert.deepEqual((await a.read()).online, [true, false]);
  c.send({ action: "resume", code, token: secret.token });
  assert.equal((await c.read()).token, secret.token);
  await c.read();
  await a.read();
  c.send({ action: "ready" });
  const started = await a.read();
  assert.ok(started.state.start > started.now);
  assert.equal((await c.read()).state.start, started.state.start);
});
