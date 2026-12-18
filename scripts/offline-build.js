import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

// Pair each service worker with the exact game build it can load offline.
// The camera model is deliberately excluded from the no-camera bundle.
export function offlineBuild() {
  return {
    name: "whiteout-offline",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      if (!bundle["index.html"]) return;
      const assets = Object.keys(bundle)
        .filter(
          (p) =>
            p.startsWith("assets/") &&
            /\.(css|js|woff2)$/.test(p) &&
            !/^assets\/(vision-|pose-worker-)/.test(p),
        )
        .sort();
      const files = [
        "mark.svg",
        "ridge.svg",
        "whiteout.webp",
        "icon-192.png",
        "icon-512.png",
        "manifest.webmanifest",
        "sky.webp",
        "operator.glb",
        "stride.webp",
        "how-to-play/index.html",
        "how-to-play/manual.css",
        "how-to-play/map.svg",
        ...readdirSync("public/audio")
          .filter((n) => /\.(wav|mp3)$/.test(n))
          .sort()
          .map((n) => "audio/" + n),
      ];
      const urls = [
        "/",
        ...assets.map((p) => "/" + p),
        ...files.map((p) => "/" + p.replace(/index\.html$/, "")),
      ];
      const worker = readFileSync("src/offline-worker.js", "utf8");
      const hash = createHash("sha256")
        .update(worker)
        .update(bundle["index.html"].source);
      for (const file of files) hash.update(readFileSync("public/" + file));
      hash.update(JSON.stringify(urls));
      const source =
        "const CACHE='whiteout-" +
        hash.digest("hex").slice(0, 16) +
        "';\nconst CORE=" +
        JSON.stringify(urls) +
        ";\n" +
        worker;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
