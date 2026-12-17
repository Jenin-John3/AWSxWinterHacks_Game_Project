// End-to-end test for two phones and both screen orientations.
// Set WHITEOUT_URL to exercise a hosted frontend.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createGameServer } from "../server/index.js";
import { mkdirSync } from "node:fs";

const server = process.env.WHITEOUT_URL ? null : createGameServer();
if (server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
}
const url =
  process.env.WHITEOUT_URL || "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-gpu", "--enable-unsafe-swiftshader"],
});
const errors = [];
mkdirSync(".local", { recursive: true });
async function open(width, height, gun) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    permissions: [],
  });
  p.setDefaultTimeout(22000);
  await p.addInitScript(() => {
    window.requestedCamera = false;
    if (navigator.mediaDevices)
      navigator.mediaDevices.getUserMedia = async () => {
        window.requestedCamera = true;
        throw Error("Arena must never request a camera");
      };
  });
  const state = {
    page: p,
    gun,
    index: -1,
    count: 0,
    host: "",
    shots: 0,
    frames: 0,
  };
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (req) => {
    if (req.url().includes("/vision/"))
      errors.push("Detector download during arena");
  });
  p.on("websocket", (ws) => {
    if (!ws.url().includes("/arena/")) return;
    state.host = ws.url().slice(0, -1);
    ws.on("framereceived", (e) => {
      const msg = JSON.parse(e.payload);
      if (msg.arena) {
        state.index = msg.id;
        state.engine = msg.engine;
      }
      if (msg.players) {
        state.snap = msg;
        state.frames++;
        state.me = msg.players[state.index];
        state.count = msg.players.filter((q) => !q.bot).length;
        state.shots = Math.max(state.shots, state.me.shots);
      }
    });
  });
  await p.goto(url);
  await p.tap('[data-act="loadout"]');
  await p.tap('[data-act="select' + gun + '"]');
  await p.tap('#overlay [data-act="arena"]');
  await p.waitForSelector("#arenaHud:not(.waiting) #aScore");
  return state;
}
const poll = async (test, message, ms = 12000) => {
  const start = Date.now();
  while (!test()) {
    if (Date.now() - start > ms)
      throw Error(message + " " + errors.slice(0, 2).join(","));
    await new Promise((r) => setTimeout(r, 80));
  }
};
const shot = async (p, name) =>
  p.screenshot({ path: ".local/arena-" + name + ".jpg", quality: 92 });
try {
  const [a, b] = await Promise.all([open(390, 844, 1), open(360, 740, 2)]);
  await poll(
    () => a.count >= 2 && b.count >= 2,
    "did not share a live outpost",
  );
  assert.equal(a.host, b.host);
  if (process.env.WHITEOUT_MATCH_URL)
    assert.equal(
      new URL(a.host).host,
      new URL(process.env.WHITEOUT_MATCH_URL).host,
    );
  assert.notEqual(a.index, b.index);
  assert.equal(a.me.gun, 1);
  assert.equal(b.me.gun, 2);
  assert.match(a.engine, /Cedar 4/);
  console.log(
    "Two live players entered the same map with different weapons on " +
      a.engine +
      ".",
  );
  await poll(
    () => a.snap.now >= a.snap.start && a.snap.now < a.snap.end,
    "no active round",
  );
  await shot(b.page, "summit");
  await b.page.tap("#aAim");
  await b.page.waitForTimeout(340);
  await shot(b.page, "scope");
  const origin = { ...a.me };
  // Two simultaneous touches, one to advance and one to hold fire.
  const box = await a.page.locator("#stick").boundingBox();
  const btn = await a.page.locator("#aFire").boundingBox();
  const dev = await a.page.context().newCDPSession(a.page);
  const start = {
    x: box.x + box.width * 0.5,
    y: box.y + box.height * 0.2,
    id: 1,
  };
  const fire = {
    x: btn.x + btn.width * 0.5,
    y: btn.y + btn.height * 0.5,
    id: 2,
  };
  await dev.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [start, fire],
  });
  await poll(() => a.shots >= 3, "held fire failed");
  await dev.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [start, { ...fire, x: fire.x - 42 }],
  });
  await poll(() => Math.abs(a.me.yaw - origin.yaw) > 0.1, "drag aim failed");
  await shot(a.page, "lynx");
  await dev.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  assert.ok(Math.hypot(a.me.x - origin.x, a.me.z - origin.z) > 0.25);
  await a.page.tap("#aReload");
  await poll(() => a.me.reload > 0, "reload failed");
  await a.page.tap("#aPulse");
  await poll(() => a.me.heat > a.snap.now, "pulse failed");
  await poll(
    () => b.snap.players[a.index].shots >= 3,
    "second player missing shots",
  );
  assert.ok(a.snap.audit[0] >= 3);
  console.log(
    "Concurrent movement, drag aim, firing, reload, pulse, remote shots and Cedar decisions passed.",
  );
  await a.page.tap("#aScore");
  await a.page.waitForSelector("#aBack");
  await a.page.tap("#aBack");
  await a.page.waitForSelector("#aBoard", { state: "hidden" });
  await b.page.setViewportSize({ width: 740, height: 360 });
  await b.page.waitForSelector("#aFire");
  await b.page.waitForFunction(
    () => document.querySelector("#arenaHud").clientWidth === 740,
  );
  await shot(b.page, "landscape");
  const before = b.shots;
  await b.page.tap("#aFire");
  await poll(() => b.shots > before, "landscape fire failed");
  await b.page.setViewportSize({ width: 360, height: 740 });
  await b.page.waitForSelector("#aFire");
  for (const p of [a.page, b.page]) {
    assert.equal(await p.evaluate(() => window.requestedCamera), false);
    await p.tap("#aExit");
    await p.tap('#overlay [data-act="back"]');
    await p.waitForSelector("#menu");
  }
  assert.deepEqual(errors.slice(0, 3), []);
  console.log(
    "Landscape and portrait, leave, zero camera requests and zero detector loads passed.",
  );
} finally {
  await browser.close();
  server?.close();
}
