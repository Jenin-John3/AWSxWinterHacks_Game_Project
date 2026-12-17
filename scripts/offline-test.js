import { chromium } from "@playwright/test";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createGameServer } from "../server/index.js";
const service = process.env.WHITEOUT_URL ? null : createGameServer();
if (service) {
  service.listen(0, "127.0.0.1");
  await once(service, "listening");
}
const url =
  process.env.WHITEOUT_URL ||
  "http://127.0.0.1:" + service.address().port + "/";
const b = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-gpu", "--enable-unsafe-swiftshader"],
});
mkdirSync(".local", { recursive: true });
try {
  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 740 },
  });
  const problems = [];
  p.on("pageerror", (e) => problems.push(e.message));
  p.on("websocket", () => problems.push("unexpected multiplayer connection"));
  p.on("request", (r) => {
    if (r.url().includes("/vision/"))
      problems.push("unexpected detector request");
  });
  await p.goto(url);
  await p.waitForFunction(
    () => !!navigator.serviceWorker.controller,
    undefined,
    { timeout: 25000 },
  );
  const keys = await p.evaluate(async () => {
    const key = (await caches.keys()).find((k) => k.startsWith("whiteout-"));
    const c = await caches.open(key);
    return (await c.keys()).map((req) => new URL(req.url).pathname);
  });
  console.log("cache", keys.length, keys.slice(-3));
  assert.ok(keys.includes("/operator.glb"));
  assert.ok(
    !keys.some(
      (k) => k.includes("vision") || k.includes("pose") || k.includes("match"),
    ),
  );
  console.log(
    "Static files cached:",
    keys.length,
    "No camera detector or room data.",
  );
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForSelector("#arenaLabel:has-text('Local arena')");
  await p.tap("#footer a");
  await p.waitForSelector("figure img");
  await p.evaluate(() => document.querySelector("figure img").decode());
  await p.screenshot({ path: ".local/manual.jpg", quality: 90 });
  await p.tap("a.start");
  await p.tap("#menu [data-act=arena]");
  await p.waitForSelector("#connection:has-text('LOCAL')");
  await p.waitForTimeout(2800);
  await p.tap("#aFire");
  await p.waitForFunction(() =>
    document.getElementById("aAmmo").textContent.startsWith("23"),
  );
  await p.screenshot({ path: ".local/local-play.jpg", quality: 90 });
  await p.tap("#aExit");
  await p.tap("#overlay [data-act=back]");
  await p.waitForSelector("#menu");
  assert.deepEqual(problems, []);
  console.log(
    "Offline reload, guide, map graphics, bot simulation, fire and exit passed.",
  );
} finally {
  await b.close();
  service?.close();
}
