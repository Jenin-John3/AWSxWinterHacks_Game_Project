import { LIMIT, STALE, validFix, offset, survivors } from "../src/ground.js";
import { freshPlayer } from "./referee.js";
import { callsign } from "../src/identity.js";
import { rules, loaded } from "../src/rules.js";

// Only this object changes health, awards a kill or decides the winner.
// IDs don't change when someone leaves. Socket credentials live in the host.
export class Ground {
  constructor(code, ref, now, teams = false) {
    this.ref = ref;
    this.r = ref.room(code, "ground");
    this.r.players = [];
    this.r.capacity = LIMIT;
    this.teams = teams;
    this.host = 0;
    this.nextId = 0;
    this.deadline = now + 30 * 60000;
    this.revision = 0;
    this.events = [];
  }
  get players() {
    return this.r.players.filter(Boolean);
  }
  join(name, now) {
    if (
      this.r.start ||
      this.finished ||
      now >= this.deadline ||
      this.players.length >= LIMIT ||
      this.nextId >= 500
    )
      return null;
    const id = this.nextId++;
    const team = this.teams
      ? Number(
          this.players.reduce((sum, p) => sum + (p.team === 0 ? 1 : -1), 0) > 0,
        )
      : 0;
    const p = freshPlayer(
      callsign(
        name,
        "Wolf" + (id + 1),
        this.players.map((q) => q.name),
      ),
    );
    Object.assign(p, { id, team, alive: true, online: true, seq: 0 });
    this.r.players[id] = p;
    this.revision++;
    return p;
  }
  position(p, m, now) {
    if (this.finished || !p.alive || !p.online || !validFix(m)) return false;
    if (!this.origin && p.id === this.host)
      this.origin = { lat: m.lat, lng: m.lng };
    if (!this.origin) return false;
    const pos = offset(this.origin, m);
    if (Math.hypot(pos.x, pos.y) > 500) return false;
    Object.assign(p, pos, { accuracy: m.accuracy, fixAt: now });
    return true;
  }
  fresh(p, now) {
    return p.fixAt != null && now - p.fixAt < STALE;
  }
  ready(p, now) {
    if (this.finished || this.r.start || !p.online || !this.fresh(p, now))
      return false;
    p.ready = true;
    this.revision++;
    return true;
  }
  start(p, now) {
    const roster = this.players;
    if (
      this.finished ||
      this.r.start ||
      now + rules.countdown >= this.deadline ||
      p.id !== this.host ||
      survivors(roster, this.teams).size < 2 ||
      !roster.every((q) => q.online && q.ready && this.fresh(q, now))
    )
      return false;
    this.r.start = now + rules.countdown;
    this.r.end = this.deadline;
    this.revision++;
    return true;
  }
  exit(p, now, reason = "left", killer = null) {
    if (!p.alive || this.finished) return;
    if (!this.r.start) {
      delete this.r.players[p.id];
      if (this.host === p.id)
        this.host = (this.players.find((q) => q.online) ?? this.players[0])?.id;
      if (!this.players.length) this.finish(now);
    } else {
      this.eliminate(p, reason, killer);
      if (survivors(this.players, this.teams).size <= 1) this.finish(now);
    }
    this.revision++;
  }
  eliminate(p, reason, killer) {
    p.alive = false;
    p.killer = killer?.id;
    p.reason = reason;
    p.immune = this.deadline;
    p.hp = 0;
    p.fixAt = null;
    delete p.x;
    delete p.y;
    delete p.targets;
    if (killer) killer.score++;
    this.events.push({ kind: "out", to: p.id, by: killer?.id, reason });
    this.revision++;
  }
  finish(now) {
    this.finished = true;
    this.r.end = now;
    const remaining = survivors(this.players, this.teams);
    this.winner =
      this.r.start && remaining.size === 1 ? [...remaining][0] : null;
    this.origin = null;
    for (const q of this.players) {
      q.fixAt = null;
      delete q.x;
      delete q.y;
      delete q.targets;
    }
    this.revision++;
  }
  tick(now) {
    if (this.finished) return;
    if (now >= this.deadline) return this.finish(now);
    // Resolve a whole time slice before choosing the winner. If the last
    // two devices both lost their fixes this tick the result is a draw.
    let dropped = false;
    for (const p of this.players) {
      if (!p.alive) continue;
      const disconnected = !p.online && now - p.dropped >= 25000;
      if (!this.r.start) {
        if (disconnected) this.exit(p, now, "disconnected");
        else if (p.ready && !this.fresh(p, now)) {
          p.ready = false;
          this.revision++;
        }
      } else if (disconnected || now - p.fixAt >= 45000) {
        this.eliminate(p, disconnected ? "disconnected" : "location lost");
        dropped = true;
      }
    }
    if (dropped && survivors(this.players, this.teams).size <= 1)
      this.finish(now);
  }
  canFire(p, m, now) {
    if (
      !p.online ||
      !p.alive ||
      !this.fresh(p, now) ||
      this.finished ||
      !this.r.start ||
      now < this.r.start ||
      now >= this.r.end ||
      !Number.isSafeInteger(m.seq) ||
      m.seq <= p.seq
    )
      return false;
    p.seq = m.seq;
    return this.ref.authorize(this.r, p.id, "fire", now);
  }
  shot(p, m, now, resolve) {
    if (!this.canFire(p, m, now)) return;
    p.ammo = loaded(p, now) - 1;
    p.next = now + 220;
    p.shots++;
    p.reloadAt = p.ammo ? 0 : now + rules.reload;
    const q = resolve(p, m, now);
    const valid =
      !!q &&
      q !== p &&
      q.alive &&
      this.fresh(q, now) &&
      (!this.teams || p.team !== q.team);
    const hit =
      valid &&
      this.ref.authorize(this.r, p.id, "tag", now, {
        shot: true,
        onTarget: true,
        protected: q.shieldEnd > now,
        target: q.id,
      });
    const result = {
      kind: hit ? "hit" : valid ? "block" : "miss",
      by: p.id,
      ammo: p.ammo,
      reloadAt: p.reloadAt,
    };
    if (valid) result.to = q.id;
    if (hit) {
      result.damage = Math.min(q.hp, rules.damage);
      q.hp -= result.damage;
      result.hp = q.hp;
      p.hits++;
      if (!q.hp) this.exit(q, now, "eliminated", p);
    }
    return result;
  }
  snapshot(now) {
    return {
      now,
      code: this.r.code,
      teams: this.teams,
      host: this.host,
      start: this.r.start,
      end: this.r.end,
      finished: !!this.finished,
      winner: this.winner,
      checks: this.r.audit.allow + this.r.audit.deny,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        ready: p.ready,
        online: p.online,
        alive: p.alive,
        shield: p.shieldEnd > now,
        hp: p.hp,
        kills: p.score,
        killer: p.killer,
        reason: p.reason,
        ...(this.fresh(p, now) && p.alive
          ? {
              accuracy: p.accuracy,
              ...(this.r.start ? { x: p.x, y: p.y } : {}),
            }
          : {}),
      })),
    };
  }
}
