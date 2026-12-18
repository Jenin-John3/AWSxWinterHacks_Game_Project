// Device-only preferences, with a safe default for private browsing.
import { cleanName } from "./identity.js";
const key = "whiteout-controls-v1";
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const reduced =
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
export const prefs = {
  name: cleanName(saved.name),
  size: [3, 4].includes(saved.size) ? saved.size : 2,
  left: saved.left === true,
  low: saved.low === true,
  quiet: saved.quiet ?? reduced,
  muted: saved.muted === true,
  haptic: saved.haptic === true,
  sensitivity: [65, 85, 100, 120, 145].includes(saved.sensitivity)
    ? saved.sensitivity
    : 100,
};
export function remember() {
  document.documentElement.dataset.motion = prefs.quiet ? "reduce" : "full";
  document.documentElement.dataset.hand = prefs.left ? "left" : "right";
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {}
}
export function buzz(kind = "shot") {
  if (!prefs.haptic || document.hidden || !navigator.vibrate) return;
  try {
    navigator.vibrate(
      kind === "down" ? [18, 28, 18] : kind === "hurt" ? 24 : 9,
    );
  } catch {}
}
remember();
