import { createHash } from "node:crypto";
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
const url =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const sha = "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a";
const model = "public/vision/pose.task";
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/vision", {
  recursive: true,
});
const data = existsSync(model)
  ? readFileSync(model)
  : Buffer.from(await (await fetch(url)).arrayBuffer());
if (createHash("sha256").update(data).digest("hex") !== sha)
  throw Error("Pose model checksum mismatch");
writeFileSync(model, data);
console.log("Pose Landmarker Lite verified.");
