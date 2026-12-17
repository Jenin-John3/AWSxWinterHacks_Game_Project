// Build a self-contained source bundle for a single Node host, including
// Elastic Beanstalk. Upload and account operations are deliberately separate.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { zipSync, strToU8 } from "fflate";
import { createHash } from "node:crypto";

const source = JSON.parse(readFileSync("package.json", "utf8"));
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const { name, version, private: isPrivate, type, author, engines } = source;
const dependencies = {};
const runtime = {
  name,
  version,
  private: isPrivate,
  type,
  author,
  engines,
  scripts: { start: "node server/index.js" },
  dependencies,
};
const packages = { "": { name, version, dependencies, engines } };
for (const id of ["@cedar-policy/cedar-wasm", "ws"]) {
  const key = "node_modules/" + id;
  const item = lock.packages[key];
  if (
    item.version !== source.dependencies[id] ||
    Object.keys(item.dependencies || {}).length
  )
    throw Error("Review the runtime dependency closure for " + id);
  packages[key] = item;
  dependencies[id] = item.version;
}
const json = (value) => strToU8(JSON.stringify(value, null, 2) + "\n");
const files = {
  "package.json": json(runtime),
  "package-lock.json": json({
    name,
    version,
    lockfileVersion: 3,
    requires: true,
    packages,
  }),
  Procfile: strToU8("web: node server/index.js\n"),
};
for (const rel of [
  "server/index.js",
  "server/origins.js",
  "server/ground.js",
  "server/ground-host.js",
  "src/ground.js",
  "server/game.js",
  "server/arena.js",
  "server/referee.js",
  "server/referee.cedar",
  "src/rules.js",
  "src/identity.js",
  "src/arena/map.js",
  "src/arena/simulation.js",
]) {
  files[rel] = readFileSync(rel);
}
// Production assets only. Never bundle Git metadata, credentials, local
// sessions, test fixtures, captures or the development tree.
for (const entry of readdirSync("dist", {
  withFileTypes: true,
  recursive: true,
})) {
  if (!entry.isFile()) continue;
  const rel = entry.parentPath.replaceAll("\\", "/") + "/" + entry.name;
  if (
    !/^dist\/(?!.*(?:^|\/)\.)(?:[\w.-]+\/)*[\w.-]+\.(?:html|css|js|mjs|json|svg|png|jpg|webp|woff2?|webmanifest|txt|xml|mp3|wav|task|wasm|glb)$/.test(
      rel,
    )
  )
    continue;
  files[rel] = readFileSync(rel);
}
for (const rel of [
  "dist/index.html",
  "dist/operator.glb",
  "dist/sw.js",
  "dist/vision/pose.task",
  "dist/how-to-play/index.html",
])
  if (!files[rel]?.length) throw Error("Missing build output: " + rel);
const archive = zipSync(files, { level: 6 });
const out = ".local/whiteout-node.zip";
mkdirSync(".local", { recursive: true });
writeFileSync(out, archive);
console.log(
  out,
  Object.keys(files).length + " files",
  archive.length + " bytes",
);
console.log("SHA-256", createHash("sha256").update(archive).digest("hex"));
