import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { publicLinks, checkPage } from "../scripts/release.js";
import { sitePages } from "../scripts/site.js";

test("public checks target only the given HTTPS game and match origins", () => {
  const site = "https://play.example";
  const backend = "https://203.0.113.10";
  assert.deepEqual(publicLinks([site + "/", backend]), { site, backend });
  assert.deepEqual(publicLinks([backend]), { site: backend, backend });
  for (const args of [
    [],
    [site, backend, "extra"],
    [site + "/#join=ABC234"],
    [site, backend + "/health"],
    ["http://127.0.0.1:4173"],
    [site, "http://localhost"],
  ])
    assert.throws(() => publicLinks(args));
});

test("a preview or a stale game URL cannot pass the release page check", () => {
  const html = readFileSync("index.html", "utf8");
  const site = "https://play.example";
  const page = (preview) =>
    sitePages({ site, preview }).transformIndexHtml.handler(html);
  assert.doesNotThrow(() => checkPage(page(false), site));
  assert.throws(() => checkPage(page(true), site));
  assert.throws(() => checkPage(page(false), "https://other.example"));
  assert.throws(() => checkPage("<html>Sign in first</html>", site));
});
