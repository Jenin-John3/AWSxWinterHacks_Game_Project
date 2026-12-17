// A user-initiated, one-session HTTPS tunnel. No registration or account keys.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import QRCode from "qrcode";
import { createGameServer } from "../server/index.js";
import { createInterface } from "node:readline";
if (!existsSync("dist/index.html"))
  throw Error("Run npm run build before sharing.");
mkdirSync(".local", { recursive: true });
const key = ".local/pinggy-session";
if (!existsSync(key)) {
  const result = spawnSync(
    "ssh-keygen",
    ["-q", "-t", "ed25519", "-C", "whiteout-test", "-f", key, "-N", ""],
    { stdio: "inherit", windowsHide: true },
  );
  if (result.status !== 0)
    throw Error("Install OpenSSH Client to share the game.");
}
const server = createGameServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const port = server.address().port;
console.log(
  "Starting a public HTTPS test session for the built game only. Keep this terminal open. Ctrl+C closes the session.",
);
const tunnel = spawn(
  "ssh",
  [
    "-T",
    "-o",
    "ConnectTimeout=12",
    "-o",
    "ConnectionAttempts=2",
    "-p",
    "443",
    "-o",
    "ServerAliveInterval=20",
    "-o",
    "ServerAliveCountMax=3",
    "-o",
    "ExitOnForwardFailure=yes",
    "-o",
    "StrictHostKeyChecking=accept-new",
    "-o",
    "UserKnownHostsFile=.local/pinggy-host",
    "-o",
    "IdentitiesOnly=yes",
    "-o",
    "IdentityFile=" + key,
    "-o",
    "BatchMode=yes",
    "-R",
    "0:127.0.0.1:" + port,
    "whiteout@free.pinggy.io",
  ],
  { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
);
let announced = false;
function onLine(line) {
  const url = line.match(/https:\/\/[a-z0-9-]+\.free\.pinggy\.net/i)?.[0];
  if (!url) {
    console.log(line);
    return;
  }
  if (announced) return;
  announced = true;
  writeFileSync(".local/current-url.txt", url + "\n");
  console.log(
    "\nOPEN ON BOTH PHONES\n" +
      url +
      "\nSelect Enter site on the Pinggy notice. Free test sessions expire after one hour.",
  );
  QRCode.toString(url, { type: "terminal", small: true }, (err, s) => {
    if (!err) console.log(s);
  });
}
for (const input of [tunnel.stdout, tunnel.stderr])
  createInterface({ input }).on("line", onLine);
function stop() {
  tunnel.kill();
  server.close();
  process.exit(0);
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
tunnel.once("error", (e) => {
  console.error(e.message);
  process.exit(1);
});
tunnel.once("exit", (code) => {
  console.log("Test link closed.");
  process.exit(code ?? 0);
});
