// Exercise the deployable static site and Node game service on separate ports.
// No provider login, public server or paid resource is involved.
import { build, preview } from "vite";
import { chromium } from "@playwright/test";
import { createGameServer } from "../server/index.js";
import { readFileSync, mkdirSync } from "node:fs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

const host = "127.0.0.1";
const url = (server) => "http://" + host + ":" + server.address().port;
const site = "https://whiteout.example";
const output = ".local/test-static";
const targets = JSON.parse(readFileSync("vercel.json", "utf8"));
const headers = Object.fromEntries(
  targets.headers[0].headers.map((h) => [h.key, h.value]),
);
// Localhost is a secure context for the virtual camera, but uses ws not wss.
headers["Content-Security-Policy"] = headers["Content-Security-Policy"].replace(
  "wss:",
  "ws://127.0.0.1:*",
);
const read = (path) => readFileSync(output + "/" + path, "utf8");
mkdirSync(".local", { recursive: true });
async function compile(backend) {
  Object.assign(process.env, {
    VERCEL: "0",
    VERCEL_ENV: "production",
    VERCEL_PROJECT_PRODUCTION_URL: backend ? "whiteout.example" : "",
    VERCEL_URL: "",
    WHITEOUT_SITE_URL: "",
    WHITEOUT_MATCH_URL: backend,
  });
  await build({ mode: "vercel", logLevel: "error", build: { outDir: output } });
  for (const path of ["index.html", "how-to-play/index.html"]) {
    const html = read(path);
    assert.ok(html.includes((backend ? site : "") + "/share.jpg"));
    assert.equal(html.includes('rel="canonical"'), !!backend);
    assert.ok(!html.includes("__WHITEOUT_SITE__"));
    assert.equal(html.includes("noindex"), !backend);
  }
  assert.equal(read("robots.txt").includes(site + "/sitemap.xml"), !!backend);
  if (backend) assert.ok(read("sitemap.xml").includes(site + "/how-to-play/"));
}

async function scenario(id, env) {
  const child = spawn(process.execPath, ["scripts/" + id + "-test.js"], {
    env: { ...process.env, ...env },
    stdio: "inherit",
    windowsHide: true,
    timeout: 140000,
  });
  const [status] = await once(child, "exit");
  assert.equal(status, 0, id + " split deployment scenario failed");
}

await compile("");
const web = await preview({
  configFile: false,
  logLevel: "error",
  build: { outDir: output },
  preview: { host, port: 0, headers },
});
const client = url(web.httpServer);
const svc = createGameServer({ origins: client });
try {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-gpu", "--enable-unsafe-swiftshader"],
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("websocket", (ws) => errors.push("Unexpected socket " + ws.url()));
    await p.goto(client + "/#join=ABC234");
    await p.waitForSelector("#arenaLabel:has-text('Local arena')");
    for (const act of ["join", "host", "solo", "range"])
      assert.ok(await p.locator("#menu [data-act=" + act + "]").isDisabled());
    await p.screenshot({ path: ".local/static-preview.jpg", quality: 90 });
    await p.tap("#menu [data-act=arena]");
    await p.waitForSelector("#connection:has-text('LOCAL')");
    assert.deepEqual(errors, []);
    console.log(
      "Unconfigured preview plays locally with bots, without connecting to any server.",
    );
  } finally {
    await browser.close();
  }
  svc.listen(0, host);
  await once(svc, "listening");
  const backend = url(svc);
  await compile(backend);
  assert.notEqual(backend, client);
  console.log("Web and room servers are separate.", client, backend);
  for (const id of ["duel", "arena", "reconnect", "offline"])
    await scenario(id, {
      WHITEOUT_URL: client + "/",
      WHITEOUT_MATCH_URL: backend,
    });
} finally {
  svc.close();
  await web.close();
}
