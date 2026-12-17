import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";
export default defineConfig(({ mode }) => ({
  plugins: mode === "nodegame" ? [] : [cloudflare({ inspectorPort: false })],
  build: {
    target: "es2022",
    outDir: mode === "nodegame" ? "dist" : "dist-edge",
  },
  worker: { format: "iife" },
}));
