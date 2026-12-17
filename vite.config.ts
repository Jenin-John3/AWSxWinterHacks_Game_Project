import { defineConfig, loadEnv } from "vite";
import { offlineBuild } from "./scripts/offline-build.js";
import { deployment, sitePages } from "./scripts/site.js";

export default defineConfig(async ({ mode }) => {
  const standalone = mode === "nodegame" || mode === "vercel";
  const settings = deployment(
    mode,
    loadEnv(mode, process.cwd(), ["WHITEOUT_", "VERCEL_"]),
  );
  const plugins = standalone
    ? []
    : [
        (await import("@cloudflare/vite-plugin")).cloudflare({
          inspectorPort: false,
        }),
      ];
  return {
    plugins: [...plugins, sitePages(settings), offlineBuild()],
    define: {
      "import.meta.env.WHITEOUT_SERVER": JSON.stringify(settings.endpoint),
    },
    build: { target: "es2022", outDir: standalone ? "dist" : "dist-edge" },
    worker: { format: "iife" },
  };
});
