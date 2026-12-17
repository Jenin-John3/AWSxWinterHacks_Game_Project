import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import QRCode from "qrcode";
import { origin } from "../server/origins.js";

export function publicLinks(args) {
  if (args.length < 1 || args.length > 2)
    throw Error(
      "Usage: npm run verify:release -- <https://game> [https://server]",
    );
  const site = origin(args[0], "Game site");
  const backend = origin(args[1] ?? site, "Match server");
  if (![site, backend].every((s) => s.startsWith("https://")))
    throw Error("Use HTTPS for both public origins.");
  return { site, backend };
}

export function checkPage(html, site) {
  const href = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
  if (
    href !== site + "/" ||
    html.includes("noindex") ||
    !html.includes("Whiteout")
  )
    throw Error(
      "Expected an indexable Whiteout release at the canonical URL. Check the Production domain and match server settings.",
    );
}

// The public command uses normal TLS verification. The local split test
// exercises the same checks against loopback servers and a test canonical.
export async function verifyGame(site, backend, canonical = site) {
  const get = async (url) => {
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw Error(url + " returned HTTP " + res.status);
    return res;
  };
  checkPage(await (await get(site + "/")).text(), canonical);
  const data = await (await get(backend + "/health")).json();
  if (data.game !== "Whiteout" || !/^Cedar 4\./.test(data.engine))
    throw Error(
      "Expected a Whiteout server running Cedar 4 at the match origin.",
    );
  console.log("Game page and match service found.", data.engine);
  for (const id of ["royale", "duel", "arena", "reconnect", "offline"]) {
    const child = spawn(process.execPath, ["scripts/" + id + "-test.js"], {
      env: {
        ...process.env,
        WHITEOUT_URL: site + "/",
        WHITEOUT_MATCH_URL: backend,
      },
      stdio: "inherit",
      windowsHide: true,
      timeout: 160000,
    });
    const [status] = await once(child, "exit");
    if (status !== 0)
      throw Error(
        id + " failed. Check the match origin, browser and server logs.",
      );
  }
}

export async function playCard(site, directory) {
  mkdirSync(directory, { recursive: true });
  const link = site + "/";
  await QRCode.toFile(join(directory, "Play-Whiteout-QR.png"), link, {
    width: 1080,
    margin: 4,
    errorCorrectionLevel: "H",
  });
  writeFileSync(join(directory, "Play-Whiteout.txt"), link + "\n");
}
