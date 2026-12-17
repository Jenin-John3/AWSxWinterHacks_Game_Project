import { origin } from "../server/origins.js";
import { readFileSync } from "node:fs";

export function deployment(mode, env) {
  const isStatic = mode === "vercel";
  const host =
    isStatic && (env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL);
  const site = env.WHITEOUT_SITE_URL || (host ? "https://" + host : "");
  // The bundled AWS server always works on its own origin. A separate
  // Vercel build must name the multiplayer backend explicitly.
  const backend = isStatic && env.WHITEOUT_MATCH_URL;
  if (
    isStatic &&
    env.VERCEL === "1" &&
    backend &&
    !backend.startsWith("https://")
  )
    throw Error("Use an HTTPS match origin on Vercel.");
  return {
    site: site ? origin(site, "WHITEOUT_SITE_URL") : "",
    endpoint: backend
      ? origin(backend, "WHITEOUT_MATCH_URL")
      : isStatic
        ? null
        : "",
    preview: isStatic && (env.VERCEL_ENV === "preview" || !backend),
  };
}

function metadata(html, site, preview) {
  // With no public site the canonical link would become href="/". Vite
  // would then try to import the project directory as an asset.
  const page = site
    ? html
    : html
        .replace(/\s*<link\s+rel="canonical"[^>]*>/i, "")
        .replace(/\s*<meta\s+property="og:url"[^>]*>/i, "");
  const source = page.replaceAll("__WHITEOUT_SITE__", site);
  if (site && !preview) return source;
  return source
    .replace(/\s*<meta name="robots"[^>]*>/i, "")
    .replace(
      "</head>",
      '<meta name="robots" content="noindex,nofollow" />\n  </head>',
    );
}

export function sitePages({ site, preview }) {
  return {
    name: "whiteout-public-origin",
    enforce: "post",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return metadata(html, site, preview);
      },
    },
    generateBundle(_, bundle) {
      if (!bundle["index.html"]) return;
      const emit = (fileName, source) =>
        this.emitFile({ type: "asset", fileName, source });
      const manual = readFileSync("public/how-to-play/index.html", "utf8");
      emit("how-to-play/index.html", metadata(manual, site, preview));
      const indexable = site && !preview;
      const botRules = indexable
        ? "User-agent: *\nAllow: /\nDisallow: /ground/\nDisallow: /arena/\nDisallow: /match\nDisallow: /health\nSitemap: " +
          site +
          "/sitemap.xml\n"
        : "User-agent: *\nDisallow: /\n";
      emit("robots.txt", botRules);
      if (indexable)
        emit(
          "sitemap.xml",
          '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' +
            site +
            "/</loc></url>\n  <url><loc>" +
            site +
            "/how-to-play/</loc></url>\n</urlset>\n",
        );
    },
  };
}
