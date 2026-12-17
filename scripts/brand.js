// Build icons and the link preview from our in-game typography, artwork and map.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { COVER, RELAY, SPAWNS } from "../src/arena/map.js";
const uri = (file, type) =>
  "data:" + type + ";base64," + readFileSync(file).toString("base64");
const mark = uri("public/mark.svg", "image/svg+xml");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const photo = uri("public/whiteout.webp", "image/webp");
  const font = uri(
    "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-normal.woff2",
    "font/woff2",
  );
  const body = uri(
    "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
    "font/woff2",
  );
  await p.setContent(`<style>
 @font-face{font-family:Barlow;src:url(${font})} @font-face{font-family:Space;src:url(${body})}
 body{margin:0;background:#06111b;color:#fff;font:700 25px Space}
 main{height:630px;padding:48px 60px;box-sizing:border-box;background:linear-gradient(90deg,#04121af8,#08151ea0 50%,transparent 72%), url(${photo}) 50% 34%/cover}
 header{display:flex;align-items:center;gap:15px;letter-spacing:.14em}
 header img{width:58px}
 h1{font:171px/.99 Barlow;letter-spacing:-.032em;transform:skew(-7deg);margin:0 0 18px}
 small{display:block;color:#ff783e;font:bold 22px monospace;letter-spacing:.14em;margin-top:128px}
 p{margin:0;font-size:30px;color:#d7e7eb}
 footer{margin-top:86px;font:bold 18px monospace;letter-spacing:.12em}
 </style><main><header><img src="${mark}">HEISENET</header><small>SPITI VALLEY &nbsp; / &nbsp; WINTER FPS</small><h1>WHITEOUT</h1><p>AR Royale &nbsp;·&nbsp; Arena &nbsp;·&nbsp; Camera duels</p><footer>FREE TO PLAY &nbsp; / &nbsp; MOBILE WEB</footer></main>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "public/share.jpg", quality: 91 });
  for (const size of [192, 512]) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(
      `<style>*{margin:0}body{display:grid;place-items:center;height:100%;background:radial-gradient(circle at 50% 5%,#164154,#07141f 77%)}img{width:68%;transform:translateY(-3%)}</style><img src="${mark}">`,
    );
    await p.screenshot({ path: "public/icon-" + size + ".png" });
  }
} finally {
  await browser.close();
}
const xy = (v) => Math.round(240 + v * 9.25);
const colors = {
  blue: "#3289a5",
  orange: "#d5632f",
  cabin: "#84a5b5",
  signal: "#8aebef",
};
const shape = COVER.map(
  ([x, z, w, d, h, k]) =>
    '<rect x="' +
    xy(x - w / 2) +
    '" y="' +
    xy(z - d / 2) +
    '" width="' +
    w * 9.25 +
    '" height="' +
    d * 9.25 +
    '" fill="' +
    (colors[k] || "#597282") +
    '" stroke="#c4dfed" stroke-opacity=".5"/>',
).join("\n");
const spawn = SPAWNS.map(
  ([x, z]) =>
    '<circle cx="' + xy(x) + '" cy="' + xy(z) + '" r="4" fill="#c8f2ff" />',
).join("\n");
writeFileSync(
  "public/how-to-play/map.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480">
 <title>Spiti Relay</title>
 <pattern id="grid" width="37" height="37" x="18" y="18" patternUnits="userSpaceOnUse"><path d="M0 0H37M0 0V37" stroke="#7090a355"/></pattern>
 <rect width="480" height="480" fill="#0e202d"/>
 <rect x="18" y="18" width="444" height="444" fill="url(#grid)" stroke="#7398a8" stroke-width="2"/>
 <circle cx="${xy(RELAY.x)}" cy="${xy(RELAY.z)}" r="${RELAY.radius * 9.25}" fill="#f1742020" stroke="#ff893a" stroke-width="3" stroke-dasharray="10 4"/>
 ${shape}
 ${spawn}
 <g fill="#e0f8fc" font-family="monospace" font-weight="bold" text-anchor="middle" font-size="14"><text x="240" y="233">RELAY</text><text x="110" y="115" fill="#0c2231">A</text><text x="370" y="374" fill="#0c2231">B</text></g>
</svg>\n`,
);
