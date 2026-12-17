export const rules = Object.freeze({
  countdown: 3000,
  clip: 6,
  cycle: 390,
  reload: 1550,
  shield: 1900,
  charge: 8500,
  goal: 10,
  immunity: 900,
  duel: 60000,
  solo: 30000,
  range: 30000,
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
