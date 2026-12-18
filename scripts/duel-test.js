// E2E smoke test with Google's public MediaPipe sample delivered as a virtual camera.
// No recordings or screenshots are uploaded or stored in the public directory.
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { once } from "node:events";
import assert from "node:assert/strict";
import { createGameServer } from "../server/index.js";

mkdirSync(".local", { recursive: true });
const fixture = ".local/pose.jpg";
if (!existsSync(fixture))
  writeFileSync(
    fixture,
    Buffer.from(
      await (
        await fetch("https://storage.googleapis.com/mediapipe-assets/pose.jpg")
      ).arrayBuffer(),
    ),
  );
assert.equal(
  createHash("sha256").update(readFileSync(fixture)).digest("hex"),
  "c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b",
);
const feed = resolve(".local/pose.y4m");
const convert = spawnSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-loop",
    "1",
    "-i",
    fixture,
    "-vf",
    "crop=960:540:20:90,scale=640:360,fps=15,format=yuv420p",
    "-t",
    "2",
    "-y",
    feed,
  ],
  { stdio: "inherit", windowsHide: true },
);
assert.equal(convert.status, 0, "Install FFmpeg to provide a camera fixture");
const svc = createGameServer();
svc.listen(0, "127.0.0.1");
await once(svc, "listening");
const url =
  process.env.WHITEOUT_URL || "http://127.0.0.1:" + svc.address().port + "/";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--use-file-for-fake-video-capture=" + feed,
    "--enable-gpu",
  ],
});
const failures = [];
const expectedSocket = new URL(process.env.WHITEOUT_MATCH_URL || url).host;
const action = (page, id) =>
  page
    .locator('[data-act="' + id + '"]:visible')
    .first()
    .click();
async function player(width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    permissions: ["camera"],
  });
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("request", (req) => {
    if (
      new URL(req.url()).origin !== new URL(url).origin &&
      !req.url().startsWith("blob:")
    )
      failures.push("Unexpected HTTP request: " + req.url());
  });
  p.on("websocket", (ws) => {
    if (new URL(ws.url()).host !== expectedSocket)
      failures.push("Unapproved match host");
    ws.on("framesent", (e) => {
      const data = JSON.parse(e.payload);
      if (
        !Object.keys(data).every((k) =>
          ["action", "mode", "code", "hit", "time", "token"].includes(k),
        )
      )
        failures.push("Unexpected outbound field");
    });
  });
  p.setDefaultTimeout(20000);
  return p;
}
try {
  const a = await player(393, 844),
    b = await player(360, 740);
  await a.goto(url);
  await action(a, "host");
  const code = await a.innerText(".code");
  await a.locator("#qr[src]").evaluate((el) => el.decode());
  await b.goto(url + "#join=" + code);
  await action(b, "submit");
  await Promise.all([a.waitForSelector(".line"), b.waitForSelector(".line")]);
  await Promise.all([action(a, "camera"), action(b, "camera")]);
  for (const p of [a, b])
    await p.waitForFunction(
      () =>
        document.querySelector("#previewStatus")?.textContent ===
        "Target locked",
    );
  console.log("Camera locked on both devices.");
  await Promise.all([action(a, "ready"), action(b, "ready")]);
  await a.waitForSelector("#hud");
  // Inspect only the transparent game overlay, never camera pixels.
  await a.waitForFunction(() => {
    const canvas = document.querySelector("#field");
    const pixels = canvas
      .getContext("2d")
      .getImageData(0, 0, canvas.width, canvas.height).data;
    let red = 0;
    for (let i = 0; i < pixels.length; i += 16) {
      if (
        pixels[i] > 230 &&
        pixels[i + 1] < 60 &&
        pixels[i + 2] < 85 &&
        pixels[i + 3] > 60 &&
        pixels[i + 3] < 150
      )
        red++;
    }
    return red > (pixels.length / 16) * 0.008;
  });
  console.log("Translucent red body highlight confirmed.");
  await a.waitForTimeout(3400);
  await b.tap("#pulse");
  await b.waitForSelector("#pulse.on");
  const fire = await a.locator("#fire").boundingBox();
  await a.mouse.move(fire.x + fire.width / 2, fire.y + fire.height / 2);
  await a.mouse.down();
  await a.waitForSelector('#panel h2:has-text("Victory")', { timeout: 45000 });
  await a.mouse.up();
  await b.waitForSelector('#panel h2:has-text("Defeat")');
  assert.equal(await a.innerText(".stats div:first-child strong"), "3 : 0");
  for (const p of [a, b])
    assert.equal(
      await p.evaluate(
        () =>
          document.querySelector("video").srcObject.getVideoTracks()[0].enabled,
      ),
      false,
    );
  assert.ok(Number(await b.innerText(".stats div:last-child strong")) > 0);
  console.log("Shield, damage, victory and defeat confirmed.");
  await a.click("summary");
  assert.match(await a.innerText("details"), /Cedar 4/);
  assert.match(await a.innerText(".ruling"), /Thermal pulse blocked/);
  await action(a, "again");
  await action(b, "again");
  await a.waitForSelector("#hud");
  await b.waitForSelector("#hud");
  await a.waitForFunction(
    () => document.querySelector("#score span")?.textContent === "0",
  );
  await action(a, "exit");
  await action(a, "back");
  await b.waitForSelector("#menu");
  for (const p of [a, b])
    assert.equal(
      await p.evaluate(() => document.querySelector("video").srcObject),
      null,
    );
  assert.deepEqual(failures, []);
  console.log(
    "Rematch reset, camera shutdown and outbound event shape passed.",
  );
} finally {
  await browser.close();
  svc.close();
}
