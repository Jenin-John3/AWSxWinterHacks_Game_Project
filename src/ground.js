// Positions are rounded before the first transmission. Room snapshots contain
// offsets from a private origin, never latitude and longitude.
export const LIMIT = 50,
  CELL = 5,
  ACCURACY = 40,
  STALE = 20000;
export function fix(coords) {
  return {
    lat: Math.round(coords.latitude * 20000),
    lng: Math.round(coords.longitude * 20000),
    accuracy: Math.ceil(coords.accuracy),
  };
}
export function validFix({ lat, lng, accuracy }) {
  return (
    Number.isSafeInteger(lat) &&
    Math.abs(lat) <= 1800000 &&
    Number.isSafeInteger(lng) &&
    Math.abs(lng) <= 3600000 &&
    Number.isInteger(accuracy) &&
    accuracy >= 0 &&
    accuracy <= ACCURACY
  );
}
export function offset(origin, position) {
  const metres = 111320 / 20000;
  const dx = ((position.lng - origin.lng + 10800000) % 7200000) - 3600000;
  return {
    x:
      CELL *
      Math.round(
        (dx * Math.cos(((origin.lat / 20000) * Math.PI) / 180) * metres) / CELL,
      ),
    y: CELL * Math.round(((position.lat - origin.lat) * metres) / CELL),
  };
}
export function delta(angle) {
  return (((angle % 360) + 540) % 360) - 180;
}
export function bearing(x, y) {
  return (Math.atan2(x, y) * 180) / Math.PI;
}
// Rear camera axis after the device's Z-X-Y orientation rotations.
// Pointing straight into the ground doesn't define a compass bearing.
export function orientation({
  alpha,
  beta,
  gamma,
  absolute,
  webkitCompassHeading,
}) {
  if (![alpha, beta, gamma].every(Number.isFinite)) return;
  const rad = Math.PI / 180,
    a = alpha * rad,
    b = beta * rad,
    g = gamma * rad;
  const x =
    -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const y =
    -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  if (Math.hypot(x, y) < 0.25) return;
  const compass =
    Number.isFinite(webkitCompassHeading) && webkitCompassHeading >= 0;
  return {
    yaw: delta(
      bearing(x, y) + (compass && !absolute ? webkitCompassHeading + alpha : 0),
    ),
    absolute: absolute || compass,
    pitch: Math.asin(-Math.cos(b) * Math.cos(g)) / rad,
  };
}

export function survivors(players, teams) {
  return new Set(
    players.filter((p) => p.alive).map((p) => (teams ? p.team : p.id)),
  );
}

// Pick from 24 directions and three staggered rows. One byte per
// opponent describes the exact virtual slot drawn on this phone.
const directions = 24,
  step = 360 / directions;
function projection(id, name, slot, metres) {
  const row = [0, 1, -1][slot % 3];
  return {
    id,
    name,
    slot,
    metres,
    yaw: delta(Math.floor(slot / 3) * step + row * 4),
    pitch: row * 11,
  };
}
export function unpackTargets(layout, byId) {
  return (layout || []).map(([id, slot, metres]) =>
    projection(id, byId.get(id).name, slot, metres),
  );
}
export function targets(state, id, previous = []) {
  const me = state.players.find((q) => q.id === id);
  if (me?.x == null || !me.alive) return [];
  const old = new Map(previous.map((q) => [q.id, q])),
    taken = new Set(),
    rivals = [];
  for (const q of state.players) {
    if (
      q.id === id ||
      !q.alive ||
      q.x == null ||
      (state.teams && q.team === me.team)
    )
      continue;
    const dx = q.x - me.x,
      dy = q.y - me.y;
    const metres = Math.hypot(dx, dy);
    // A close GPS pair has no useful bearing. Give that pair a stable
    // virtual direction rather than implying it identifies a real body.
    const angle = metres < 10 ? delta((q.id - id) * 137.508) : bearing(dx, dy);
    const before = old.get(q.id);
    // Reserve stable slots before filling gaps. One elimination must never
    // pull the next opponent under a held trigger. Allow a little GPS drift.
    const stable =
      before && Math.abs(delta(before.anchor - angle)) < step * 0.8;
    const anchor = stable ? before.anchor : Math.round(angle / step) * step;
    const slot = stable ? before.slot : null;
    if (slot != null) taken.add(slot);
    rivals.push({
      id: q.id,
      name: q.name,
      metres: Math.round(metres),
      anchor,
      slot,
    });
  }
  for (const q of rivals) {
    if (q.slot == null) {
      const centre = q.anchor / step;
      for (let i = 0; i < directions * 3; i++) {
        const ring = Math.floor(i / 3);
        const column =
          (centre + (ring % 2 ? 1 : -1) * Math.ceil(ring / 2) + directions) %
          directions;
        const key = column * 3 + (i % 3);
        if (!taken.has(key)) {
          taken.add(key);
          q.slot = key;
          break;
        }
      }
    }
    Object.assign(q, projection(q.id, q.name, q.slot, q.metres));
  }
  return rivals;
}
export function sighted(list, yaw, pitch) {
  if (
    !Number.isFinite(yaw) ||
    !Number.isFinite(pitch) ||
    Math.abs(pitch) > 90 ||
    Math.abs(yaw) > 360
  )
    return;
  return list.find(
    (q) =>
      Math.abs(delta(q.yaw - yaw)) <= 3.1 && Math.abs(q.pitch - pitch) <= 4.4,
  );
}
