import { defineConfig, exports } from "cf/config";
export default defineConfig({
  worker: {
    name: "whiteout-heisenet",
    compatibilityDate: "2026-12-10",
    entrypoint: "./server/edge.js",
    workersDev: true,
    exports: {
      ArenaRoom: exports.durableObject({ storage: "sqlite" }),
      DuelRoom: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
