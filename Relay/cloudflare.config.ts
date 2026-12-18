import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
  worker: {
    name: "brrcade-akhada",
    compatibilityDate: "2026-12-17",
    entrypoint: "./worker.mjs",
    workersDev: true,
    env: {
      DOOR: bindings.rateLimit({
        namespace: "71826012",
        simple: { limit: 50, period: 60 }
      })
    },
    exports: {
      Bout: exports.durableObject({ storage: "sqlite" })
    }
  }
});
