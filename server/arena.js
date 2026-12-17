import { Arena } from "../src/arena/simulation.js";
import { GUNS } from "../src/arena/map.js";
// Adapt shared simulation state into the very same policy schema as camera duels.
// No player IDs, positions, damage or cooldowns are accepted from clients.
export class ArenaHost {
  constructor(referee) {
    this.ref = referee;
    this.members = new Map();
  }
  add(peer, gun, name) {
    const now = Date.now();
    if (!this.members.size) {
      this.log = this.ref.room("Spiti", "arena");
      this.game = new Arena(now, (p, action, t, ctx) => {
        if (p.bot) return true;
        const r = this.log;
        r.start = this.game.start;
        r.end = this.game.end;
        r.players[p.id] = {
          ammo: p.mag,
          reloadAt: p.reload,
          chargedAt: p.charge,
          immune: p.dead,
          next: p.next,
          capacity: GUNS[p.gun].mag,
        };
        return this.ref.authorize(r, p.id, action, t, ctx);
      });
    }
    const id = this.game.join(now, gun, name);
    if (id < 0) {
      peer.send(JSON.stringify({ error: "full" }));
      peer.close(1000, "Full");
      return;
    }
    this.members.set(peer, { id, last: now, tokens: 40 });
    peer.send(JSON.stringify({ id, arena: true, engine: this.ref.engine }));
    this.send(peer, this.game.snapshot(now));
    this.timer ??= setInterval(() => this.step(), 66);
  }
  send(peer, packet) {
    if (peer.readyState === 1 && !(peer.bufferedAmount > 128000)) {
      try {
        peer.send(JSON.stringify(packet));
      } catch {
        this.remove(peer);
      }
    }
  }
  step() {
    const t = Date.now();
    const round = this.game.round;
    this.game.tick(t);
    if (round !== this.game.round)
      this.log.audit = { allow: 0, deny: 0, recent: [] };
    const snap = this.game.snapshot(t);
    snap.audit = [this.log.audit.allow, this.log.audit.deny];
    for (const [peer, state] of this.members) {
      if (t - state.last > 18000 || peer.readyState !== 1) {
        this.remove(peer);
        continue;
      }
      this.send(peer, snap);
    }
  }
  read(peer, raw) {
    const s = this.members.get(peer);
    if (!s) return;
    const now = Date.now();
    s.tokens = Math.min(40, s.tokens + (now - s.last) * 0.026) - 1;
    s.last = now;
    if (s.tokens < 0 || typeof raw !== "string" || raw.length > 512) {
      this.remove(peer);
      return;
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return this.remove(peer);
    }
    if (!data || typeof data !== "object") return;
    this.game.input(s.id, data, now);
  }
  remove(peer) {
    const s = this.members.get(peer);
    if (!s) return;
    this.game.leave(s.id, Date.now());
    this.members.delete(peer);
    if (peer.readyState === 1) peer.close(1000, "Left");
    if (!this.members.size) {
      clearInterval(this.timer);
      this.timer = null;
      this.game = null;
    }
  }
}
