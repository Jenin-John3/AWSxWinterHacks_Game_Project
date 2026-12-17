// Validate the exact distributable outside of this repo's parent node_modules.
import { strict as assert } from "node:assert";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { unzipSync } from "fflate";

const tmp = realpathSync(tmpdir());
const dir = mkdtempSync(join(tmp, "whiteout-package-"));
const zip = unzipSync(readFileSync(".local/whiteout-node.zip"));
const exec = (args, opts = {}) => {
  const run = spawnSync(process.execPath, args, {
    windowsHide: true,
    stdio: "inherit",
    timeout: 150000,
    ...opts,
  });
  if (run.error) throw run.error;
  assert.equal(run.status, 0, "Process failed: " + args[0]);
};
let node;
try {
  for (const [name, content] of Object.entries(zip)) {
    assert.match(
      name,
      /^(?:package(?:-lock)?\.json|Procfile|(?:server|src|dist)\/[\w./-]+)$/,
    );
    const file = resolve(dir, name);
    assert(
      file.startsWith(dir + sep) &&
        !name.split("/").some((s) => s.startsWith(".")),
    );
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, { flag: "wx" });
  }
  exec(
    [
      process.env.npm_execpath,
      "ci",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--omit=dev",
    ],
    { cwd: dir },
  );
  node = spawn(
    process.execPath,
    [
      "--input-type=module",
      "--eval",
      `
 import {createGameServer} from "./server/index.js";
 const svc=createGameServer();
 svc.listen(0,"127.0.0.1",()=>process.send(svc.address().port));
 process.on("disconnect",()=>process.exit(0));`,
    ],
    {
      windowsHide: true,
      cwd: dir,
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    },
  );
  const deadline = AbortSignal.timeout(15000);
  const [port] = await once(node, "message", { signal: deadline });
  const url = "http://127.0.0.1:" + port + "/";
  const data = await (await fetch(url + "health")).json();
  assert.match(data.engine, /^Cedar 4\./);
  console.log("Unpacked bundle", data);
  for (const scenario of [
    "ground",
    "royale",
    "duel",
    "arena",
    "offline",
    "reconnect",
  ])
    exec(["scripts/" + scenario + "-test.js"], {
      env: {
        ...process.env,
        WHITEOUT_LOCAL_TEST_PORT: String(port),
        WHITEOUT_URL: url,
        WHITEOUT_MATCH_URL: url,
      },
    });
} finally {
  if (node?.connected) node.disconnect();
  if (node && node.exitCode === null && !node.signalCode)
    await once(node, "exit", { signal: AbortSignal.timeout(5000) }).catch(() =>
      node.kill(),
    );
  const real = realpathSync(dir);
  if (
    real === dir &&
    dirname(real) === tmp &&
    /^whiteout-package-[a-zA-Z0-9]+$/.test(basename(real))
  )
    rmSync(real, { recursive: true, maxRetries: 3 });
}
