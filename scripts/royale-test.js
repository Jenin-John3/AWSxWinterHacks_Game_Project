// Browser test: virtual cameras and synthetic GPS, never physical devices.
import { chromium } from "@playwright/test";
import { createGameServer } from "../server/index.js";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".local", { recursive: true });
const service = process.env.WHITEOUT_URL ? null : createGameServer();
if (service) {
  service.listen(0, "127.0.0.1");
  await once(service, "listening");
}
const url =
  process.env.WHITEOUT_URL ||
  "http://127.0.0.1:" + service.address().port + "/";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--enable-unsafe-swiftshader",
  ],
});
const errors = [],
  shots = [];
async function player(name, lat, code, width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    permissions: ["geolocation", "camera"],
    geolocation: { latitude: lat, longitude: 70, accuracy: 8 },
  });
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("websocket", (ws) => {
    if (!new URL(ws.url()).pathname.startsWith("/ground/")) return;
    ws.on("framesent", (e) => {
      const m = JSON.parse(e.payload);
      if (m.action === "fire") shots.push(m);
      if (
        JSON.stringify(m).length > 512 ||
        "landmarks" in m ||
        "frame" in m ||
        "hit" in m
      )
        errors.push("unexpected packet");
    });
  });
  p.on("request", (r) => {
    if (r.url().includes("/vision/")) errors.push("unnecessary pose model");
  });
  await p.goto(code ? url + "#field=" + code : url);
  if (!code) await p.tap("#royalePlay");
  await p.fill("#gName", name);
  if (!code) await capture(p, "setup");
  await p.tap(code ? "[data-g=join]" : "[data-g=teams]");
  await p.waitForSelector("#gRoom");
  assert.ok((await p.innerText("#gYou")).includes(name));
  assert.equal(await p.locator("video").evaluate((v) => v.srcObject), null);
  return p;
}
async function capture(p, id) {
  await p.waitForTimeout(400);
  await p.screenshot({ path: ".local/royale-" + id + ".jpg", quality: 92 });
}
try {
  const a = await player("Asha", 12, null, 844, 390);
  const code = await a.innerText("#gKey");
  const b = await player("Ravi", 12.00032, code, 740, 360);
  await b.tap("[data-g=glacier]");
  await b.waitForSelector("[data-g=glacier][aria-pressed=true]");
  // Refresh the mock after navigation so slow devices get a recent fix.
  await a
    .context()
    .setGeolocation({ latitude: 12, longitude: 70, accuracy: 8 });
  await a.tap("#gEnable");
  await a.waitForSelector("#gReady:enabled");
  await b
    .context()
    .setGeolocation({ latitude: 12.00032, longitude: 70, accuracy: 95 });
  await b.tap("#gEnable");
  await b.waitForSelector("#gStatus:has-text('Need')");
  assert.ok(await b.isDisabled("#gReady"));
  await b
    .context()
    .setGeolocation({ latitude: 12.00032, longitude: 70, accuracy: 8 });
  await b.waitForSelector("#gReady:enabled");
  await b.tap("#gReady");
  await a.tap("#gReady");
  await a.waitForSelector("#gCount:has-text('2 ready')");
  assert.ok(await a.isDisabled("#gStart"), "same-team start");
  assert.match(await a.innerText("#gStatus"), /Both teams/);
  await b.tap("[data-g=ember]");
  await b.waitForSelector("#gReady:enabled");
  await b.tap("#gReady");
  await a.waitForSelector("#gStart:enabled");
  await capture(a, "lobby");
  await a.tap("#gStart");
  await a.waitForSelector("#gFire");
  await b.waitForSelector("#gFire");
  await a.waitForTimeout(3500);
  await capture(a, "live");
  assert.equal(await a.innerText("#gAlive"), "2");
  assert.equal(await a.innerText("#gKills"), "0");
  for (const id of ["gPulse", "gReload", "gExit"]) {
    assert.ok(await a.locator("#" + id + " svg").isVisible());
    assert.ok(await a.getAttribute("#" + id, "aria-label"));
  }
  // Read back during a painted frame, before WebGL discards its buffer.
  await a.waitForFunction(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => {
          const probe = document.createElement("canvas");
          probe.width = 64;
          probe.height = 32;
          const c = probe.getContext("2d");
          c.drawImage(document.getElementById("weapon"), 0, 0, 64, 32);
          const pixels = c.getImageData(0, 0, 64, 32).data;
          resolve(
            pixels.filter((value, i) => i % 4 === 3 && value > 100).length > 12,
          );
        }),
      ),
  );
  await a.tap("#gMap");
  await a.tap("#gMapList .rival");
  assert.match(await a.innerText("#gMapList [aria-pressed=true]"), /Ravi/);
  await capture(a, "map");
  await a.tap("#gMap");
  const box = await a.locator("#gFire").boundingBox();
  await a.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await a.mouse.down();
  await a.waitForSelector('#gResult:has-text("Victory")');
  await a.mouse.up();
  await b.waitForSelector('#gDetail:has-text("Eliminated by Asha")');
  assert.match(await b.innerText("#gDetail"), /Ravi/);
  assert.match(await a.innerText("#gTitle"), /1 KILLS?/);
  assert.ok(shots.length >= 6);
  for (const p of [a, b])
    assert.equal(await p.locator("video").evaluate((v) => v.srcObject), null);
  assert.ok(await a.locator("#gBoard .lucide-trophy").isVisible());
  assert.ok(await b.locator("#gBoard .lucide-skull").isVisible());
  await capture(a, "win");
  await capture(b, "out");
  await a.tap("#gBoard [data-g=leave]");
  await a.waitForSelector("#menu");
  assert.deepEqual(errors, []);
  console.log(
    "AR Royale: lobby, team selection, consent, 2 mocked GPS positions, map, hit resolution, named elimination, winner and media cleanup passed.",
  );
} catch (e) {
  console.error(errors, shots.slice(0, 2));
  throw e;
} finally {
  await browser.close();
  service?.close();
}
