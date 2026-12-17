import { defineConfig, loadEnv, type Plugin } from "vite";
import { offlineBuild } from "./scripts/offline-build.js";
import { deployment, sitePages } from "./scripts/site.js";

// Serve live matches on the same port as Vite. Leave asset requests and
// Vite's own hot-reload WebSocket to the development server.
function devMatches(): Plugin {
  return {
    name: "whiteout-dev-matches",
    apply: "serve",
    async configureServer(dev) {
      const http = dev.httpServer;
      if (!http) return;
      const { createGameServer } = await import("./server/index.js");
      const matches = createGameServer();
      dev.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] === "/health")
          matches.emit("request", req, res);
        else next();
      });
      http.on("upgrade", (req, socket, head) => {
        if (/^\/(?:match(?:\?|$)|ground\/|arena\/)/.test(req.url || ""))
          matches.emit("upgrade", req, socket, head);
      });
      http.once("close", () => matches.close());
    },
  };
}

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
    plugins: [
      ...plugins,
      mode === "nodegame" && devMatches(),
      sitePages(settings),
      offlineBuild(),
    ],
    define: {
      "import.meta.env.WHITEOUT_SERVER": JSON.stringify(settings.endpoint),
    },
    build: { target: "es2022", outDir: standalone ? "dist" : "dist-edge" },
    worker: { format: "iife" },
  };
});
