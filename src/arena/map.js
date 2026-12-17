// Coordinates in metres. The client renders exactly the volumes the referee tests.
export const LIMIT = 24;
export const RELAY = { x: 0, z: 1.3, radius: 4.5 };
export const onRelay = (p) => distance(p, RELAY) <= RELAY.radius;
export const COVER = [
  // containers, sheds, short drifts and crates. [x,z,width,depth,height,kind]
  [-14, -14, 6, 7, 4.3, "cabin"],
  [14, 14, 6, 7, 4.3, "cabin"],
  [16, -13, 7, 2.8, 2.8, "orange"],
  [-16, 13, 7, 2.8, 2.8, "blue"],
  [-6, 6, 2.8, 7, 2.8, "orange"],
  [6, -6, 2.8, 7, 2.8, "blue"],
  [-5, -5, 4.2, 2.2, 1.9, "cargo"],
  [5, 5, 4.2, 2.2, 1.9, "cargo"],
  [-17, 2, 3.2, 3.2, 2, "cargo"],
  [17, -2, 3.2, 3.2, 2, "cargo"],
  [1, -16, 5, 2.1, 1.3, "barrier"],
  [-1, 16, 5, 2.1, 1.3, "barrier"],
  [-13, 8, 2, 2, 1.8, "crate"],
  [13, -8, 2, 2, 1.8, "crate"],
  [-10, -1, 2, 2, 1.9, "crate"],
  [10, 1, 2, 2, 1.9, "crate"],
  [-7, -16, 2, 3, 2.6, "cargo"],
  [7, 16, 2, 3, 2.6, "cargo"],
  [-15, -6, 4, 1, 1.3, "barrier"],
  [15, 6, 4, 1, 1.3, "barrier"],
  [-6, 20, 3, 1.5, 1.2, "barrier"],
  [6, -20, 3, 1.5, 1.2, "barrier"],
  [0, 1.3, 2.2, 2, 1.05, "signal"],
];
export const SPAWNS = [
  [3.4, 19],
  [-3.4, -19],
  [-20, -6],
  [20, 6],
  [-17, 19],
  [17, -19],
  [20, -18],
  [-20, 18],
  [0, -10],
  [0, 10],
  [10, -3],
  [-10, 3],
];
export const GUNS = [
  {
    name: "Kestrel 24",
    type: "Assault rifle",
    mag: 24,
    cycle: 148,
    damage: 23,
    reload: 1650,
    zoom: 1.5,
    spread: 0.017,
    kick: 1,
  },
  {
    name: "Lynx 36",
    type: "Submachine gun",
    mag: 36,
    cycle: 96,
    damage: 15,
    reload: 1300,
    zoom: 1.24,
    spread: 0.033,
    kick: 0.72,
  },
  {
    name: "Summit 8",
    type: "Marksman rifle",
    mag: 8,
    cycle: 625,
    damage: 58,
    reload: 2060,
    zoom: 2.5,
    spread: 0.004,
    kick: 1.55,
  },
];
export const NAMES = [
  "KITE",
  "ONYX",
  "ROOK",
  "ASHA",
  "IBEX",
  "OAK",
  "YETI",
  "RIME",
];
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);
export function clear(x, z, r = 0.42) {
  return (
    Math.abs(x) < LIMIT - r &&
    Math.abs(z) < LIMIT - r &&
    !COVER.some(
      ([cx, cz, w, d]) =>
        Math.abs(x - cx) < w / 2 + r && Math.abs(z - cz) < d / 2 + r,
    )
  );
}
export function move(p, dx, dz) {
  if (clear(p.x + dx, p.z)) p.x += dx;
  if (clear(p.x, p.z + dz)) p.z += dz;
}
export function advance(p, input, dt) {
  const { sx, sy, yaw, ads } = input;
  const len = Math.max(1, Math.hypot(sx, sy)),
    v = ((ads ? 3.1 : 5.6) * dt) / len;
  move(
    p,
    (Math.cos(yaw) * sx + Math.sin(yaw) * sy) * v,
    (Math.sin(yaw) * sx - Math.cos(yaw) * sy) * v,
  );
}
export function terrainHit(p, yaw, tilt = 0, max = 80) {
  const dx = Math.sin(yaw) || 1e-9,
    dz = -Math.cos(yaw) || 1e-9,
    dy = Math.tan(tilt) || 1e-9;
  const floor = dy < 0 ? -1.52 / dy : max;
  let near = Math.min(
    max,
    floor,
    Math.abs(((dx > 0 ? 24 : -24) - p.x) / dx),
    Math.abs(((dz > 0 ? 24 : -24) - p.z) / dz),
  );
  for (const [x, z, w, d, h] of COVER) {
    const x1 = (x - w / 2 - p.x) / dx,
      x2 = (x + w / 2 - p.x) / dx,
      z1 = (z - d / 2 - p.z) / dz,
      z2 = (z + d / 2 - p.z) / dz;
    const y1 = -1.52 / dy,
      y2 = (h - 1.52) / dy;
    const entry = Math.max(
      0,
      Math.min(x1, x2),
      Math.min(z1, z2),
      Math.min(y1, y2),
    );
    if (
      entry < near &&
      entry <= Math.min(Math.max(x1, x2), Math.max(z1, z2), Math.max(y1, y2))
    )
      near = entry;
  }
  return near;
}
export function trace(shooter, players, yaw, tilt, now) {
  let range = terrainHit(shooter, yaw, tilt),
    victim = null;
  for (const p of players) {
    if (p === shooter || p.id === shooter.id || p.dead > now || p.hp === 0)
      continue;
    const x = p.x - shooter.x,
      z = p.z - shooter.z;
    const depth = x * Math.sin(yaw) - z * Math.cos(yaw),
      side = Math.abs(x * Math.cos(yaw) + z * Math.sin(yaw));
    const y = 1.52 + Math.tan(tilt) * depth;
    if (
      depth < 0 ||
      depth >= range ||
      y < 0 ||
      y > 1.99 ||
      side > (y > 1.72 ? 0.26 : 0.44)
    )
      continue;
    victim = p;
    range = depth;
  }
  return { victim, range };
}
