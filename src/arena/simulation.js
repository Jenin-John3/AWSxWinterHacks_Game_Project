import {
  GUNS,
  NAMES,
  SPAWNS,
  advance,
  angle,
  bearing,
  clamp,
  clear,
  distance,
  move,
  onRelay,
  terrainHit,
  trace,
} from "./map.js";
import { weather } from "../rules.js";
import { callsign } from "../identity.js";
export const MAX = 8,
  DURATION = 150000,
  GOAL = 12;
export const REST = 8000;
const idle = () => ({ yaw: 0, tilt: 0, sx: 0, sy: 0, fire: false, ads: false });
const gunIndex = (v) => (Number.isInteger(v) && GUNS[v] ? v : 0);
const round = (v) => Math.round(v * 100) / 100;

function player(id, bot, gun, now) {
  const [x, z] = SPAWNS[id],
    yaw = Math.atan2(-x, z);
  return {
    id,
    bot,
    gun,
    x,
    z,
    yaw,
    tilt: 0,
    hp: 100,
    mag: GUNS[gun].mag,
    score: 0,
    deaths: 0,
    hits: 0,
    shots: 0,
    blocks: 0,
    dead: 0,
    shield: now + 2000,
    heat: 0,
    charge: 0,
    reload: 0,
    next: 0,
    lastHurt: 0,
    lastInput: 0,
    seq: 0,
    input: { ...idle(), yaw },
    brain: { until: 0, route: [], enemy: -1 },
    callsign: NAMES[id],
  };
}
function reset(p, all, t) {
  const available = SPAWNS.map(([x, z]) => ({ x, z })).filter((s) =>
    clear(s.x, s.z),
  );
  const dist = (s) =>
    Math.min(
      ...all.filter((q) => q !== p && q.dead <= t).map((q) => distance(s, q)),
    );
  const best = available.sort((a, b) => dist(b) - dist(a))[0];
  const yaw = Math.atan2(-best.x, best.z);
  Object.assign(p, best, {
    hp: 100,
    dead: 0,
    reload: 0,
    next: t + 300,
    heat: 0,
    shield: t + 1700,
    mag: GUNS[p.gun].mag,
    yaw,
    tilt: 0,
    input: { ...idle(), yaw },
    brain: { until: 0, route: [], enemy: -1 },
  });
}
// A 1 m navigation grid keeps patrols moving around cabins and containers.
const cells = Array.from({ length: 47 * 47 }, (_, i) => ({
  x: (i % 47) - 23,
  z: Math.floor(i / 47) - 23,
}));
const neighbors = cells.map((a, i) =>
  [-47, 47, 1, -1]
    .map((d) => i + d)
    .filter(
      (j) =>
        cells[j] &&
        distance(a, cells[j]) === 1 &&
        clear(cells[j].x, cells[j].z, 0.54),
    ),
);
const index = (p) => (Math.round(p.z) + 23) * 47 + Math.round(p.x) + 23;
function route(a, b) {
  const start = index(a),
    goal = index(b),
    queue = [start],
    from = new Int16Array(cells.length).fill(-1);
  if (!cells[start] || !cells[goal]) return [];
  from[start] = start;
  let best = start,
    d = distance(a, b);
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i],
      dist = distance(cells[k], b);
    if (dist < d) {
      best = k;
      d = dist;
    }
    if (dist < 1.4) break;
    for (const j of neighbors[k])
      if (from[j] === -1) {
        from[j] = k;
        queue.push(j);
      }
  }
  const path = [];
  while (best !== start) {
    path.unshift(cells[best]);
    best = from[best];
  }
  return path;
}
function think(p, all, now, dt, storm) {
  const ai = p.brain;
  const enemies = all.filter((q) => q !== p && !q.dead);
  let enemy = null,
    range = storm > 0.3 ? 10 : 26;
  for (const q of enemies) {
    const d = distance(p, q);
    if (d < range && terrainHit(p, bearing(p, q)) > d) {
      enemy = q;
      range = d;
    }
  }
  if (enemy) {
    if (ai.enemy !== enemy.id) {
      ai.enemy = enemy.id;
      ai.react = now + 700 + Math.random() * 650;
    }
    const yaw = bearing(p, enemy),
      error = angle(yaw - p.yaw);
    p.yaw += clamp(error, -dt * 3, dt * 3);
    const strafe = Math.sin(now * 0.0017 + p.id) * 1.7,
      forward = range > 8 ? 2.1 : range < 4 ? -1.6 : 0;
    move(
      p,
      (Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * dt,
      (-Math.cos(yaw) * forward + Math.sin(yaw) * strafe) * dt,
    );
    return now >= ai.react && Math.abs(error) < 0.12;
  }
  ai.enemy = -1;
  if (now > ai.until || !ai.route.length) {
    const nearest = enemies.sort((a, b) => distance(a, p) - distance(b, p))[0];
    ai.route = route(p, nearest || { x: 0, z: 0 });
    ai.until = now + 2000;
  }
  const goal = ai.route[0];
  if (goal) {
    const dir = bearing(p, goal);
    p.yaw += clamp(angle(dir - p.yaw), -dt * 5, dt * 5);
    move(p, Math.sin(dir) * dt * 2.5, -Math.cos(dir) * dt * 2.5);
    if (distance(goal, p) < 0.24) ai.route.shift();
  }
  return false;
}
export class Arena {
  constructor(now, permit = () => true) {
    this.permit = permit;
    this.start = now + 2500;
    this.end = this.start + DURATION;
    this.round = 1;
    this.last = now;
    this.events = [];
    this.players = Array.from({ length: 6 }, (_, id) =>
      player(id, true, id % 3, this.start),
    );
  }
  join(now, gun = 0, name) {
    let id = this.players.findIndex((p) => p.bot);
    if (id < 0) id = this.players.length;
    if (id >= MAX) return -1;
    const p = player(id, false, gunIndex(gun), Math.max(now, this.start));
    p.callsign = callsign(name, NAMES[id], [
      ...NAMES.filter((_, i) => i !== id),
      ...this.players.filter((q) => q.id !== id).map((q) => q.callsign),
    ]);
    this.players[id] = p;
    if (now > this.start) reset(p, this.players, now);
    return id;
  }
  leave(id, now) {
    if (this.players[id]) this.players[id] = player(id, true, id % 3, now);
  }
  input(id, m, now) {
    const p = this.players[id];
    if (
      !p ||
      p.bot ||
      p.dead ||
      now >= this.end ||
      !Number.isSafeInteger(m.seq) ||
      m.seq <= p.seq
    )
      return;
    if (![m.yaw, m.tilt, m.sx, m.sy].every(Number.isFinite)) return;
    p.seq = m.seq;
    p.lastInput = now;
    p.input = {
      sx: clamp(m.sx, -1, 1),
      sy: clamp(m.sy, -1, 1),
      yaw: angle(m.yaw),
      tilt: clamp(m.tilt, -0.85, 0.86),
      ads: m.ads === true,
      fire: m.fire === true,
      tap: p.input.tap || m.tap === true,
      pulse: p.input.pulse || m.pulse === true,
      reload: p.input.reload || m.reload === true,
    };
  }
  fire(p, now) {
    const g = GUNS[p.gun];
    if (now < p.next || !p.mag || p.reload || !this.permit(p, "fire", now))
      return;
    p.next = now + (p.bot ? 450 + Math.random() * 420 : g.cycle);
    p.mag--;
    p.shots++;
    if (!p.mag) p.reload = now + g.reload;
    const bloom = p.bot ? 0.14 : g.spread * (p.input.ads ? 0.25 : 1);
    const yaw = p.yaw + (Math.random() - 0.5) * bloom,
      tilt = p.tilt + (Math.random() - 0.5) * bloom;
    const { victim: q, range } = trace(p, this.players, yaw, tilt, now);
    const event = {
      by: p.id,
      to: q?.id ?? -1,
      x: round(p.x + Math.sin(yaw) * range),
      z: round(p.z - Math.cos(yaw) * range),
      y: round(1.52 + Math.tan(tilt) * range),
      kind: "miss",
    };
    this.events.push(event);
    if (!q) return;
    if (
      !this.permit(p, "tag", now, {
        shot: true,
        onTarget: true,
        protected: q.shield > now,
      }) ||
      q.shield > now
    ) {
      event.kind = "block";
      q.blocks++;
      return;
    }
    const damage = p.bot ? 12 : g.damage;
    p.hits++;
    q.lastHurt = now;
    event.damage = Math.min(damage, q.hp);
    q.hp -= event.damage;
    event.kind = "hit";
    if (q.hp <= 0) {
      q.dead = now + 2800;
      q.deaths++;
      p.score++;
      event.kind = "down";
      q.input = idle();
      if (p.score >= GOAL) this.end = now;
    }
  }
  tick(now) {
    this.events = [];
    const dt = Math.min(0.12, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (now > this.end + REST) {
      this.round++;
      this.start = now + 2500;
      this.end = this.start + DURATION;
      this.players = this.players.map((p) => ({
        ...player(p.id, p.bot, p.gun, this.start),
        callsign: p.callsign,
      }));
    }
    if (now < this.start || now >= this.end) return;
    const storm = weather(now - this.start).intensity;
    for (const p of this.players) {
      if (now >= this.end) break;
      if (p.dead) {
        if (now >= p.dead) reset(p, this.players, now);
        continue;
      }
      if (p.reload && p.reload <= now) {
        p.mag = GUNS[p.gun].mag;
        p.reload = 0;
      }
      if (p.hp < 100 && now - p.lastHurt > 4600)
        p.hp = Math.min(100, p.hp + dt * 7);
      if (p.bot) {
        if (think(p, this.players, now, dt, storm)) this.fire(p, now);
        continue;
      }
      if (onRelay(p) && p.charge > now)
        p.charge = Math.max(now, p.charge - dt * 1500);
      const i = p.input;
      if (now - p.lastInput > 600) continue;
      p.yaw = i.yaw;
      p.tilt = i.tilt;
      advance(p, i, dt);
      if (i.pulse && p.charge <= now && this.permit(p, "pulse", now)) {
        p.charge = now + 14000;
        p.heat = now + 4700;
        p.shield = Math.max(p.shield, now + 1250);
        this.events.push({ by: p.id, kind: "pulse" });
      }
      if (
        i.reload &&
        p.mag < GUNS[p.gun].mag &&
        !p.reload &&
        this.permit(p, "reload", now)
      )
        p.reload = now + GUNS[p.gun].reload;
      if (i.fire || i.tap) this.fire(p, now);
      i.pulse = i.tap = i.reload = false;
    }
  }
  snapshot(now) {
    return {
      now,
      start: this.start,
      end: this.end,
      round: this.round,
      events: this.events,
      players: this.players.map(
        ({
          id,
          callsign,
          bot,
          x,
          z,
          yaw,
          tilt,
          hp,
          gun,
          score,
          deaths,
          dead,
          shield,
          heat,
          charge,
          mag,
          reload,
          seq,
          shots,
          hits,
          blocks,
        }) => ({
          id,
          callsign,
          bot,
          x: round(x),
          z: round(z),
          yaw: round(yaw),
          tilt: round(tilt),
          hp: Math.ceil(hp),
          gun,
          score,
          deaths,
          dead,
          shield,
          heat,
          charge,
          mag,
          reload,
          seq,
          shots,
          hits,
          blocks,
        }),
      ),
    };
  }
}
