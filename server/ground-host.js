import { Ground } from "./ground.js";
import { targets, sighted } from "../src/ground.js";
import { rules } from "../src/rules.js";

// One host per private field. Batch roster updates rather than broadcasting
// a 50-person snapshot to 50 clients every time anyone pulls the trigger.
function send(peer, data) {
  if (peer?.readyState !== 1 || peer.bufferedAmount > 131072) return;
  try {
    peer.send(typeof data === "string" ? data : JSON.stringify(data));
  } catch {
    peer.close();
  }
}
export class GroundHost {
  constructor(code, ref, dispose = () => {}) {
    this.code = code;
    this.ref = ref;
    this.dispose = dispose;
    this.peers = new Map();
    this.members = new Map();
    this.tokens = new Map();
    this.lastPush = 0;
  }
  add(peer) {
    if (this.peers.size >= 60) {
      peer.close(1008, "Full");
      return;
    }
    this.peers.set(peer, { last: Date.now(), budget: 30 });
    this.timer ??= setInterval(() => this.tick(Date.now()), 200);
  }
  remove(peer) {
    const p = this.peers.get(peer)?.player;
    this.peers.delete(peer);
    if (p && this.members.get(p.id) === peer) {
      this.members.delete(p.id);
      p.online = false;
      p.dropped = Date.now();
      this.game.revision++;
    }
  }
  stop() {
    clearInterval(this.timer);
    this.timer = null;
    for (const peer of this.peers.keys())
      if (peer.readyState === 1) peer.close(1000, "Round closed");
    this.peers.clear();
    this.members.clear();
    this.tokens.clear();
    this.game = null;
    this.dispose();
  }
  tick(now) {
    for (const [peer, s] of this.peers) {
      if (now - s.last > (s.player ? 18000 : 9000) || peer.readyState !== 1) {
        this.remove(peer);
        if (peer.readyState === 1) peer.close(1000);
      }
    }
    const g = this.game;
    if (!g) {
      if (!this.peers.size) this.stop();
      return;
    }
    g.tick(now);
    if (g.finished && (!this.members.size || now - g.r.end > 60000))
      return this.stop();
    if (
      !this.members.size &&
      !g.players.some((p) => p.alive && now - p.dropped < 25000)
    )
      return this.stop();
    if (
      g.revision === this.sent &&
      now - this.lastPush < (g.finished ? 4000 : 1000)
    )
      return;
    this.lastPush = now;
    this.sent = g.revision;
    const state = g.snapshot(now);
    state.events = g.events.splice(0);
    const body = JSON.stringify(state),
      full = '{"state":' + body + "}";
    const spectators = JSON.stringify({
      state: {
        ...state,
        players: state.players.map(({ x, y, accuracy, ...p }) => p),
      },
    });
    for (const [id, peer] of this.members) {
      const p = g.r.players[id];
      if (!p) continue;
      if (peer.bufferedAmount > 131072) continue;
      if (p.alive && state.start && !state.finished) {
        p.targets = targets(state, id, p.targets);
        const slots = p.targets.map((q) => [q.id, q.slot, q.metres]);
        // Reuse the serialized public roster across every player.
        send(
          peer,
          '{"state":' + body + ',"layout":' + JSON.stringify(slots) + "}",
        );
      } else send(peer, p.alive ? full : spectators);
    }
  }
  read(peer, raw, now = Date.now()) {
    const session = this.peers.get(peer);
    if (!session) return;
    const fail = (error) => {
      send(peer, { error });
      peer.close(1000);
    };
    session.budget =
      Math.min(30, session.budget + (now - session.last) * 0.014) - 1;
    session.last = now;
    if (session.budget < 0 || typeof raw !== "string" || raw.length > 512)
      return fail("Invalid field packet.");
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return fail("Invalid field packet.");
    }
    if (typeof m?.action !== "string") return fail("Choose a room.");
    let g = this.game,
      p = session.player;
    if (!p) {
      if (m.action === "create" && !g) {
        this.game = g = new Ground(this.code, this.ref, now, m.teams === true);
      } else if (!g || m.action === "create")
        return fail("Room unavailable. Check the code.");
      if (m.action === "resume") {
        const id = this.tokens.get(m.token);
        p = g.r.players[id];
        if (!p || (!p.online && now - p.dropped >= 25000))
          return fail("Seat expired.");
        const old = this.members.get(id);
        if (old) {
          this.remove(old);
          old.close(1000);
        }
        p.online = true;
      } else if (["create", "join"].includes(m.action)) {
        p = g.join(m.name, now);
        if (!p) return fail("This room is full or has already started.");
      } else return fail("Choose a room.");
      session.player = p;
      this.members.set(p.id, peer);
      const token = m.action === "resume" ? m.token : crypto.randomUUID();
      this.tokens.set(token, p.id);
      g.revision++;
      send(peer, {
        token,
        id: p.id,
        seq: p.seq,
        ammo: p.ammo,
        reloadAt: p.reloadAt,
        charge: p.chargedAt,
        heat: p.thermalEnd,
        engine: this.ref.engine,
      });
      return;
    }
    if (this.members.get(p.id) !== peer) return;
    if (m.action === "leave") {
      for (const [token, id] of this.tokens)
        if (id === p.id) this.tokens.delete(token);
      g.exit(p, now);
      this.remove(peer);
      peer.close(1000);
      return;
    }
    if (g.finished || now >= g.deadline || !p.alive) return;
    if (
      m.action === "team" &&
      g.teams &&
      !g.r.start &&
      [0, 1].includes(m.team) &&
      m.team !== p.team
    ) {
      p.team = m.team;
      p.ready = false;
      g.revision++;
    } else if (m.action === "position") {
      if (!g.position(p, m, now))
        send(peer, {
          notice: g.origin
            ? "Need a better GPS fix within 500 m of the host."
            : "Waiting for the host’s GPS.",
        });
    } else if (m.action === "ready") {
      if (!g.ready(p, now))
        send(peer, { notice: "Wait for a fresh position before readying." });
    } else if (m.action === "start") {
      if (!g.start(p, now))
        send(peer, { notice: "All players need to be ready and connected." });
    } else if (m.action === "fire") {
      const shot = g.shot(p, m, now, (player, aim) => {
        const target = sighted(player.targets || [], aim.yaw, aim.pitch);
        if (target && target.id === aim.target) return g.r.players[target.id];
      });
      if (shot) {
        send(peer, { shot, now });
        if (shot.kind === "hit")
          send(this.members.get(shot.to), { hurt: shot, now });
      }
    } else if (
      ["reload", "pulse"].includes(m.action) &&
      g.ref.authorize(g.r, p.id, m.action, now)
    ) {
      if (m.action === "reload") p.reloadAt = now + rules.reload;
      else {
        p.shieldEnd = now + rules.shield;
        p.thermalEnd = now + rules.thermal;
        p.chargedAt = now + rules.charge;
      }
      send(peer, {
        ability: m.action,
        now,
        reloadAt: p.reloadAt,
        heat: p.thermalEnd,
        charge: p.chargedAt,
      });
    }
  }
}
