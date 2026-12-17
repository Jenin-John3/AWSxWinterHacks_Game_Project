import { playCard, publicLinks, verifyGame } from "./release.js";

try {
  const { site, backend } = publicLinks(process.argv.slice(2));
  console.log("Testing two virtual players on", site, "using", backend);
  await verifyGame(site, backend);
  const directory =
    ".local/release/" +
    new URL(site).host.replace(/[^a-z0-9.-]/gi, "_") +
    "-" +
    Date.now();
  await playCard(site, directory);
  console.log("Checks passed. Play link and QR saved to", directory);
  console.log("Scan the QR on two real phones before sharing.");
} catch (error) {
  console.error("Release verification failed.", error.message);
  if (error.cause?.message) console.error(error.cause.message);
  process.exitCode = 1;
}
