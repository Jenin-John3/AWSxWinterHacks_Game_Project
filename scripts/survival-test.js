import { chromium } from "@playwright/test";
import { createGameServer } from "../server/index.js";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".local", { recursive: true });
const server = createGameServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    permissions: ["camera"],
  });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("websocket", (w) => errors.push("unexpected socket"));
  await p.addInitScript(() => {
    navigator.geolocation.watchPosition = () => {
      throw Error("GPS requested");
    };
  });
  await p.goto("http://127.0.0.1:" + server.address().port);
  const shot = async (n) =>
    p.screenshot({ path: ".local/survival-" + n + ".jpg", quality: 92 });
  await p.waitForTimeout(600);
  await shot("home");
  await p.tap("#soloAR");
  await p.tap("#sStart");
  await p.waitForSelector("#gFire");
  await p.waitForTimeout(1700);
  await shot("active");
  await p.keyboard.down("Space");
  await p.waitForFunction(
    () => document.querySelector("#sKills").textContent === "1",
  );
  await p.keyboard.up("Space");
  await p.tap("#gReload");
  await p.waitForTimeout(1700);
  await p.waitForFunction(
    () => Number(document.querySelector("#gHealth").textContent) < 100,
  );
  await shot("second");
  await p.tap("#gPulse");
  await p.keyboard.down("Space");
  await p.waitForFunction(
    () => document.querySelector("#sWave").textContent === "2",
  );
  await p.keyboard.up("Space");
  await p.tap("#gExit");
  await p.waitForSelector("#gBoard");
  await p.tap("[data-s=resume]");
  await p.waitForSelector("#gFire");
  await p.tap("#gExit");
  await p.tap("#gBoard [data-s=exit]");
  await p.waitForSelector("#menu");
  assert.ok(
    await p.evaluate(
      () =>
        !document.querySelector("video").srcObject &&
        !document.querySelector("#sBots"),
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Solo AR camera, firing, incoming damage, second wave, pause, resume and cleanup passed.",
  );
} catch (e) {
  const p = browser.contexts()[0].pages()[0];
  console.log((await p.innerText("body")).slice(0, 350));
  throw e;
} finally {
  await browser.close();
  server.close();
}
