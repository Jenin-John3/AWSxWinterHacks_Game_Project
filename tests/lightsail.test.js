import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { lightsailConfig, lightsailBundle } from "../scripts/lightsail.js";

const ip = "203.0.113.10";

test("single AWS host keeps sockets on the same origin and Node private", () => {
  const config = lightsailConfig(ip);
  assert.equal(config.backend, "https://" + ip);
  assert.equal(config.site, config.backend);
  assert.ok(config.service.includes('Environment="WHITEOUT_CLIENT_ORIGINS="'));
  assert.ok(config.service.includes("Environment=HOST=127.0.0.1"));
  assert.ok(config.service.includes("Environment=PORT=4173"));
  assert.ok(config.service.includes("DynamicUser=yes"));
  assert.ok(config.http.includes("/.well-known/acme-challenge/"));
  assert.doesNotMatch(config.http, /ssl_certificate/);
  assert.ok(config.https.startsWith(config.http));
  assert.ok(config.https.includes("proxy_pass http://127.0.0.1:4173;"));
  assert.ok(config.https.includes("proxy_set_header Host " + ip + ";"));
  assert.ok(config.https.includes("proxy_set_header Upgrade $http_upgrade;"));
  assert.ok(
    config.https.includes("proxy_set_header Connection $whiteout_connection;"),
  );
  assert.ok(config.https.includes("live/" + ip + "/fullchain.pem"));
});

test("AWS plus Vercel permits only the chosen extra web origin and packs explicit files", () => {
  const config = lightsailConfig(ip, "https://Play.Example:443/");
  assert.equal(config.site, "https://play.example");
  assert.equal(config.backend, "https://" + ip);
  assert.ok(
    config.service.includes(
      'Environment="WHITEOUT_CLIENT_ORIGINS=https://play.example"',
    ),
  );
  const runtime = new Uint8Array([5, 1, 7]);
  const zip = unzipSync(lightsailBundle(config, runtime));
  assert.deepEqual(Object.keys(zip).sort(), [
    "ipv4.txt",
    "nginx-http.conf",
    "nginx-https.conf",
    "whiteout-node.zip",
    "whiteout.service",
  ]);
  assert.deepEqual(zip["whiteout-node.zip"], runtime);
  assert.equal(strFromU8(zip["ipv4.txt"]).trim(), ip);
  assert.equal(strFromU8(zip["whiteout.service"]), config.service);
  assert.equal(strFromU8(zip["nginx-https.conf"]), config.https);
  assert.equal(strFromU8(zip["nginx-http.conf"]), config.http);
});

test("reject invalid addresses and directives before building", () => {
  for (const invalid of [
    undefined,
    "example.com",
    "localhost",
    "::1",
    "001.2.3.4",
    ip + ":443",
    ip + "\nlisten 80;",
    "https://" + ip,
  ]) {
    assert.throws(() => lightsailConfig(invalid), /IPv4/);
  }
  for (const invalid of [
    "",
    "http://localhost:4100",
    "https://*.example",
    "https://example/dir",
    "https://evil\nEnvironment=FOO",
    "https://example$FOO",
    "https://host.example,second.example",
    "https://a&b.example",
    "https://a.example;",
  ]) {
    assert.throws(() => lightsailConfig(ip, invalid), /HTTPS/);
  }
});
