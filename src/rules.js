export const rules = Object.freeze({
  countdown: 3200,
  clip: 24,
  cycle: 100,
  reload: 1730,
  shield: 1250,
  thermal: 4700,
  charge: 14000,
  goal: 3,
  damage: 17,
  respawn: 3000,
  duel: 90000,
  solo: 30000,
  range: 45000,
});
export const modes = ["duel", "solo", "range"];
export const loaded = (p, now) =>
  p.reloadAt && now >= p.reloadAt ? rules.clip : p.ammo;
export const phase = (r, now) =>
  !r.start
    ? "lobby"
    : now < r.start
      ? "countdown"
      : now < r.end
        ? "live"
        : "end";
// Shared by both clients. The first front blows in ten seconds after the bell.
export function weather(elapsed) {
  const t = Math.max(0, elapsed) % 18000;
  return {
    intensity: Math.max(0, Math.min(1, (t - 10000) / 1600, (17000 - t) / 1600)),
    warning: t >= 7000 && t < 10000,
    seconds: Math.ceil((10000 - t) / 1000),
  };
}
