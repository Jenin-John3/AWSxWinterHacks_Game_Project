import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lightsailConfig, lightsailBundle } from "./lightsail.js";

const args = process.argv.slice(2);
if (args.length < 1 || args.length > 2 || !process.env.npm_execpath) {
  console.error(
    "Usage: npm run aws:prepare -- <static-IPv4> [https://public-game-host]",
  );
  process.exit(1);
}
let config;
try {
  config = lightsailConfig(...args);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const build = spawnSync(
  process.execPath,
  [process.env.npm_execpath, "run", "package:server"],
  {
    stdio: "inherit",
    windowsHide: true,
    env: {
      ...process.env,
      WHITEOUT_SITE_URL: config.site,
      WHITEOUT_MATCH_URL: "",
    },
  },
);
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);

const file = ".local/whiteout-lightsail.zip";
const bytes = lightsailBundle(config, readFileSync(".local/whiteout-node.zip"));
writeFileSync(file, bytes);
console.log("Local package only. Nothing has been uploaded or provisioned.");
console.log(file, "SHA-256", createHash("sha256").update(bytes).digest("hex"));
console.log("Planned game site", config.site);
console.log("Planned match service", config.backend);
console.log("Owner installation steps in docs/hosting.md");
