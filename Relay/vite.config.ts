import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [cloudflare({ types: { includeRuntime: false } })],
  build: { minify: true, sourcemap: false }
});
