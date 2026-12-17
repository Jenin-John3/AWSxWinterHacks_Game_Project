import { DurableObject } from "cloudflare:workers";
import * as cedar from "@cedar-policy/cedar-wasm/web";
import wasm from "@cedar-policy/cedar-wasm/web/cedar_wasm_bg.wasm";
import policy from "./referee.cedar?raw";
import { referee } from "./referee.js";
import { GroundHost } from "./ground-host.js";
import { ArenaHost } from "./arena.js";
import { modes } from "../src/rules.js";
cedar.initSync({ module: wasm });
const ref = referee(cedar, policy);
function upgrade(client) {
  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname === "/health")
      return Response.json({ game: "Whiteout", engine: ref.engine });
    if (
      req.headers.get("Upgrade") !== "websocket" ||
      req.headers.get("Origin") !== url.origin
    )
      return new Response("Not found", { status: 404 });
    const ground = url.pathname.match(/^\/ground\/([A-HJ-NP-Z2-9]{8})$/);
    if (ground) return ctx.exports.GroundRoom.getByName(ground[1]).fetch(req);
    const arena = url.pathname.match(/^\/arena\/([0-7])\/[012]$/);
    if (arena)
      return ctx.exports.ArenaRoom.getByName("spiti-" + arena[1]).fetch(req);
    const code = url.searchParams.get("room");
    if (url.pathname === "/match" && /^[A-HJ-NP-Z2-9]{6}$/.test(code))
      return ctx.exports.DuelRoom.getByName(code).fetch(req);
    return new Response("Missing room", { status: 400 });
  },
};

export class GroundRoom extends DurableObject {
  fetch(req) {
    const [client, ws] = Object.values(new WebSocketPair());
    const host = (this.host ??= new GroundHost(
      new URL(req.url).pathname.slice(8),
      ref,
      () => {
        this.host = null;
      },
    ));
    ws.accept();
    ws.addEventListener("message", (e) => host.read(ws, e.data));
    for (const type of ["error", "close"])
      ws.addEventListener(type, () => host.remove(ws));
    host.add(ws);
    return upgrade(client);
  }
}
export class ArenaRoom extends DurableObject {
  host = new ArenaHost(ref);
  fetch(req) {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    ws.addEventListener("message", (e) => this.host.read(ws, e.data));
    for (const type of ["error", "close"])
      ws.addEventListener(type, () => this.host.remove(ws));
    this.host.add(
      ws,
      Number(new URL(req.url).pathname.at(-1)),
      new URL(req.url).searchParams.get("name"),
    );
    return upgrade(client);
  }
}

const send = (ws, data) => {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
};
const fail = (ws, error) => {
  send(ws, { error });
  ws.close(1000);
};
export class DuelRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sessions = new Map();
    // Hibernation restores the last compact snapshot from either active socket.
    for (const ws of ctx.getWebSockets()) {
      let a = ws.deserializeAttachment();
      if (a instanceof Uint8Array) {
        a = JSON.parse(new TextDecoder().decode(a));
        a.state.r.players = a.state.r.players.map((values) =>
          Object.fromEntries(a.keys.map((key, i) => [key, values[i]])),
        );
      }
      if (a) {
        this.sessions.set(ws, a.seat);
        this.state = a.state;
      }
    }
    this.limits = new WeakMap();
  }
  fetch(req) {
    if (this.ctx.getWebSockets().length >= 6)
      return new Response("Full", { status: 429 });
    const [client, ws] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ws, [new URL(req.url).searchParams.get("room")]);
    return upgrade(client);
  }
  publish(event) {
    const { r, tokens } = this.state;
    const online = tokens.map((_, i) =>
      Array.from(this.sessions.values()).includes(i),
    );
    for (const [ws, seat] of this.sessions) {
      // Keep only eight decisions in memory, and four in the restore point.
      const saved = {
        ...r,
        audit: { ...r.audit, recent: r.audit.recent.slice(0, 4) },
      };
      const keys = Object.keys(saved.players[0])
        .filter((k) => k !== "killer")
        .concat("killer");
      saved.players = saved.players.map((p) => keys.map((k) => p[k]));
      ws.serializeAttachment(
        new TextEncoder().encode(
          JSON.stringify({ keys, seat, state: { ...this.state, r: saved } }),
        ),
      );
      send(ws, {
        seat,
        now: Date.now(),
        state: r,
        online,
        event,
        engine: ref.engine,
      });
    }
  }
  // Active sockets carry the compact snapshot. With both phones offline,
  // keep this instance awake just through the reconnect grace period.
  // No recovery credentials need to be written to persistent storage.
  deadline() {
    return Math.min(this.state.expires, this.state.recoverBy ?? Infinity);
  }
  scheduleExpiry() {
    clearTimeout(this.recovery);
    const until = this.deadline();
    this.ctx.storage.setAlarm(until);
    if (!this.sessions.size) {
      this.recovery = setTimeout(
        () => this.alarm(),
        Math.max(1, until - Date.now()),
      );
    }
  }
  webSocketMessage(ws, raw) {
    const t = Date.now(),
      rate = this.limits.get(ws) || { last: t, tokens: 32 };
    rate.tokens = Math.min(32, rate.tokens + 0.018 * (t - rate.last)) - 1;
    rate.last = t;
    this.limits.set(ws, rate);
    if (typeof raw !== "string" || raw.length > 512 || rate.tokens < 0)
      return ws.close(1008);
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return ws.close(1007);
    }
    if (typeof msg?.action !== "string") return ws.close(1008);
    const { action } = msg;
    if (this.state && t >= this.deadline()) {
      const known = this.sessions.has(ws);
      this.expire();
      if (known) return;
    }
    if (action === "ping") return send(ws, { pong: msg.time, now: t });
    let seat = this.sessions.get(ws);
    if (seat === undefined) {
      const code = this.ctx.getTags(ws)[0];
      if (action === "create" && modes.includes(msg.mode)) {
        if (this.state) return fail(ws, "Room unavailable. Try again.");
        this.state = {
          r: ref.room(code, msg.mode, msg),
          tokens: [],
          expires: t + 1800000,
        };
        seat = 0;
      } else {
        if (!this.state || msg.code !== code)
          return fail(ws, "Room not found. Check the six characters.");
        if (action === "resume") {
          seat = this.state.tokens.indexOf(msg.token);
          if (seat < 0) return fail(ws, "Session expired.");
          for (const [old, id] of this.sessions)
            if (id === seat) {
              this.sessions.delete(old);
              old.close(1000);
            }
        } else if (action === "join") {
          seat = this.state.tokens.length;
          if (
            !ref.act(this.state.r, seat, "join", t, false, undefined, msg.name)
          )
            return fail(ws, "Room is full or in play.");
        } else return fail(ws, "Invalid session.");
      }
      this.sessions.set(ws, seat);
      this.state.tokens[seat] ??= crypto.randomUUID();
      if (this.sessions.size === this.state.tokens.length)
        delete this.state.recoverBy;
      this.scheduleExpiry();
      send(ws, { code, token: this.state.tokens[seat] });
      this.publish({ seat, action });
      return;
    }
    if (action === "leave") return this.expire();
    if (
      !["ready", "fire", "pulse", "reload", "rematch"].includes(action) ||
      this.sessions.size < this.state.tokens.length
    )
      return;
    const e = ref.act(
      this.state.r,
      seat,
      action,
      t,
      msg.hit === true,
      msg.target,
    );
    if (e) this.publish(e);
    else send(ws, { now: t, seat, state: this.state.r, rejected: action });
  }
  webSocketClose(ws, code) {
    // The hibernating API leaves the outgoing side open until we acknowledge.
    // A browser otherwise waits out the whole reconnect window to close.
    if (code !== 1006 && ws.readyState !== WebSocket.CLOSED) ws.close(1000);
    this.disconnect(ws);
  }
  disconnect(ws) {
    const seat = this.sessions.get(ws);
    if (!this.sessions.delete(ws) || !this.state) return;
    // A second disconnect or a partial return must not extend the first deadline.
    this.state.recoverBy ??= Date.now() + 25000;
    this.publish({ seat, action: "offline" });
    this.scheduleExpiry();
  }
  webSocketError(ws) {
    this.disconnect(ws);
  }
  expire() {
    clearTimeout(this.recovery);
    for (const ws of this.sessions.keys())
      if (ws.readyState === 1) fail(ws, "Room closed. Start a new match.");
    this.sessions.clear();
    this.state = null;
    this.ctx.storage.deleteAlarm();
  }
  alarm() {
    if (!this.state) return;
    if (Date.now() < this.deadline()) return this.scheduleExpiry();
    this.expire();
  }
}
