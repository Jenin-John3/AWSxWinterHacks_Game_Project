import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server/index.js";
import { clientOrigins, acceptsClient, origin } from "../server/origins.js";
import { deployment, sitePages } from "../scripts/site.js";
import { readFileSync } from "node:fs";

test("a clean clone builds without a public URL or a root-directory asset", () => {
  for (const path of ["index.html", "public/how-to-play/index.html"]) {
    const html = readFileSync(path, "utf8");
    for (const mode of ["nodegame", "vercel"]) {
      const plugin = sitePages(deployment(mode, {}));
      const local = plugin.transformIndexHtml.handler(html);
      assert.doesNotMatch(
        local,
        /__WHITEOUT_SITE__|rel="canonical"|property="og:url"/,
      );
      assert.match(local, /noindex,nofollow/);
      const release = sitePages(
        deployment(mode, {
          WHITEOUT_SITE_URL: "https://whiteout.example",
          WHITEOUT_MATCH_URL: "https://match.example",
        }),
      ).transformIndexHtml.handler(html);
      assert.match(
        release,
        /rel="canonical"\s+href="https:\/\/whiteout\.example\//,
      );
      assert.doesNotMatch(release, /noindex|__WHITEOUT_SITE__/);
    }
  }
});

test("public configuration accepts only explicit origins and keeps secrets out", () => {
  for (const value of [
    "*",
    "https://*.example.org",
    "http://remote.example",
    "https://test.example/rooms",
    "https://name:pass@test.example",
    "https://test.example#abc",
    "https://test.example?key=1",
    "file:///tmp",
    "https://test.example/../",
    "https://a.example\\b",
    "wss://ws.example",
    "null",
    "",
  ]) {
    assert.throws(() => origin(value), /HTTPS origin/);
  }
  assert.equal(origin("https://HOST.Example:443/"), "https://host.example");
  assert.equal(origin("http://127.0.0.1:8080"), "http://127.0.0.1:8080");
  assert.equal(origin("http://[::1]:8080"), "http://[::1]:8080");
  const env = {
    VERCEL_PROJECT_PRODUCTION_URL: "game.example",
    VERCEL_URL: "preview.example",
    VERCEL_ENV: "production",
    VERCEL_API_SECRET: "do-not-ship",
    WHITEOUT_MATCH_URL: "https://ws.example/",
  };
  assert.deepEqual(deployment("vercel", env), {
    site: "https://game.example",
    endpoint: "https://ws.example",
    preview: false,
  });
  assert.equal(
    deployment("vercel", { ...env, VERCEL_ENV: "preview" }).preview,
    true,
  );
  assert.equal(deployment("vercel", {}).endpoint, null);
  assert.equal(deployment("nodegame", env).endpoint, "");
  assert.equal(
    deployment("nodegame", { WHITEOUT_SITE_URL: "https://play.example" }).site,
    "https://play.example",
  );
  assert.throws(
    () =>
      deployment("vercel", {
        VERCEL: "1",
        WHITEOUT_MATCH_URL: "http://localhost:4173",
      }),
    /HTTPS/,
  );
});

test("hosted socket checks match exact origins only", () => {
  const allow = clientOrigins(
    "https://play.example, https://dev.example:8443/",
  );
  const accepts = (source) =>
    acceptsClient({ host: "aws.example", origin: source }, allow);
  for (const yes of [
    "https://play.example",
    "https://dev.example:8443",
    "https://aws.example",
  ])
    assert.equal(accepts(yes), true);
  for (const no of [
    undefined,
    "null",
    "https://play.example.bad",
    "https://dev.example",
    "http://play.example",
    "https://play.example:444",
    "https://a.play.example",
    "https://play.example@other.example",
    "ftp://aws.example",
  ])
    assert.equal(accepts(no), false);
  assert.throws(() => clientOrigins("https://example.com,*"));
});

test("both online modes accept the configured site and refuse an unrelated preview", async (t) => {
  const svc = createGameServer({ origins: "https://whiteout.example" });
  svc.listen(0, "127.0.0.1");
  await once(svc, "listening");
  const root = "ws://127.0.0.1:" + svc.address().port;
  t.after(() => svc.close());
  for (const path of ["/match", "/arena/0/0", "/ground/SNQW2345"]) {
    const allowed = new WebSocket(root + path, {
      origin: "https://whiteout.example",
    });
    await once(allowed, "open");
    const closed = once(allowed, "close");
    allowed.close();
    await closed;
    for (const origin of [
      "https://unrelated.example",
      "https://whiteout.example.other",
    ]) {
      const denied = new WebSocket(root + path, { origin });
      await assert.rejects(once(denied, "open"));
    }
  }
});
