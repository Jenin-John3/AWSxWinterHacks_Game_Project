import { delta } from "./ground.js";

// Filter tiny sensor fluctuations, but follow intentional turns quickly.
// Swipe offsets are added after this filter so touch input stays direct.
export function smoothHeading(current, target, dt) {
  const error = delta(target - current);
  const tau = 10 + 46 / (1 + error * error * 2);
  return delta(current + error * -Math.expm1(-dt / tau));
}

// Feedback only. Never offset the camera, hit test or network aim.
export function weaponMotion() {
  let x = 0,
    y = 0,
    lastYaw,
    lastPitch;
  return function step(yaw, pitch, dt) {
    const reset = lastYaw === undefined || dt > 100 || dt <= 0;
    const rate = reset ? 0 : 1000 / dt;
    const blend = reset ? 1 : -Math.expm1(-dt / 65);
    const clamp = (n) => Math.max(-1, Math.min(1, n));
    x += ((reset ? 0 : clamp((delta(yaw - lastYaw) * rate) / 165)) - x) * blend;
    y += ((reset ? 0 : clamp(((pitch - lastPitch) * rate) / 120)) - y) * blend;
    lastYaw = yaw;
    lastPitch = pitch;
    return { turn: x, rise: y };
  };
}
