import { defineConfig } from "vite";
import { offlineBuild } from "./scripts/offline-build.js";
import { cloudflare } from "@cloudflare/vite-plugin";
export default defineConfig(({ mode }) => ({
  plugins: [
    mode !== "nodegame" && cloudflare({ inspectorPort: false }),
    offlineBuild(),
  ],
  build: {
    target: "es2022",
    outDir: mode === "nodegame" ? "dist" : "dist-edge",
  },
  worker: { format: "iife" },
}));
