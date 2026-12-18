import {
  GUNS,
  NAMES,
  advance,
  move,
  angle,
  bearing,
  distance,
  clamp,
} from "./map.js";
import { weaponMotion } from "../motion.js";
import { buzz } from "../preferences.js";
import { weather } from "../rules.js";
import { sound, wind } from "../audio.js";
import { controls } from "./input.js";
import { openArena } from "./session.js";
import { createScene } from "./scene.js";
import { makeDisplay, leaderboard } from "./display.js";

const $ = (id) => document.getElementById(id);
let scenePromise;
export function prepareScene(canvas) {
  return (scenePromise ??= createScene(canvas).catch((e) => {
    scenePromise = null;
    throw e;
  }));
}
export function play({ scene, weapon, gun, toast, paused, offline = false }) {
  const hud = $("arenaHud"),
    board = $("aBoard"),
    display = makeDisplay();
  const weaponStats = GUNS[gun];
  const steps = new Map();
  const sway = weaponMotion();
  let stride = 0,
    gait = 0;
  function footsteps(now, snapshot, storm) {
    for (const p of snapshot.players) {
      const previous = steps.get(p.id);
      const d = previous ? distance(p, previous) : Infinity;
      if (d < 1.23 && !p.dead) continue;
      const gap = previous ? now - previous.now : Infinity;
      steps.set(p.id, { x: p.x, z: p.z, now });
      if (d > 2.9 || p.dead || gap < 140) continue;
      const mine = p.id === id;
      const range = distance(p, me);
      if (!mine && range > 12) continue;
      const level = mine ? 0.57 : (1 - range / 12) ** 1.5 * 0.82;
      const pan = mine ? 0 : Math.sin(bearing(me, p) - state.yaw);
      sound(
        "step" + ((++stride % 3) + 1),
        mine ? 1.04 : 0.93,
        level * (1 - storm * 0.68),
        pan,
      );
    }
  }
  let id = -1,
    room,
    snap,
    me,
    ps = [],
    lastPacket = 0;
  let kick = 0,
    ads = 0,
    lastShot = -1e5,
    frameId,
    previous = performance.now(),
    lastInput = -500,
    boardAt = -1e5;
  let ended = false,
    showBoard = false,
    stopped = false,
    tickAt = 0,
    moveLag = 0;
  const pausedInput = () =>
    !snap ||
    ended ||
    showBoard ||
    paused() ||
    document.hidden ||
    !!snap.players[id].dead;
  function toggleBoard() {
    if (ended || paused() || !snap) return;
    showBoard = !showBoard;
    boardAt = -1e5;
    board.hidden = !showBoard;
  }
  function back(e) {
    if (e.target.closest("#aBack")) toggleBoard();
  }
  board.addEventListener("click", back);
  const input = controls(hud, pausedInput, toggleBoard),
    state = input.state;
  board.hidden = true;
  hud.classList.add("waiting");
  $("aIntro").innerHTML =
    "<strong>SPITI RELAY</strong><span>Joining the outpost…</span>";
  $("aIntro").hidden = false;
  function receive(next, seat, instance) {
    const t = performance.now(),
      p = next.players[seat];
    const fresh = !snap || next.round !== snap.round || instance !== room;
    if (fresh || (!p.dead && me.dead)) {
      input.clear();
      state.yaw = p.yaw;
      state.tilt = p.tilt;
      me = { ...p };
      lastShot = -1e5;
      ads = kick = 0;
      moveLag = gait = 0;
    }
    if (fresh) {
      hud.classList.remove("waiting");
      ps = next.players.map((a) => ({ ...a }));
      showBoard = ended = false;
      board.hidden = true;
      steps.clear();
      display.reset(t, p.callsign);
      sound("tap");
    }
    if (p.reload > next.now && p.reload !== me.reload)
      sound("reload", [1, 1.17, 0.88][gun]);
    id = seat;
    room = instance;
    lastPacket = t;
    snap = next;
    footsteps(t, next, weather(next.now - next.start).intensity);
    for (const q of snap.players) {
      let r = ps[q.id];
      if (!r || q.bot !== r.bot || q.dead !== r.dead || distance(q, r) > 3)
        ps[q.id] = { ...q };
      else Object.assign(r, q, { x: r.x, z: r.z, yaw: r.yaw, tilt: r.tilt });
    }
    Object.assign(me, p, { x: me.x, z: me.z });
    for (const e of next.events) {
      scene.effect(e, next.players, id, t);
      display.event(e, id, t, next.players);
      if (e.by === seat) {
        if (e.kind === "pulse") sound("pulse");
        else {
          lastShot = t;
          kick = Math.min(1.7, kick + weaponStats.kick);
          buzz(e.kind === "down" ? "down" : "shot");
          sound("shot", [1, 1.18, 0.82][gun]);
          if (e.kind === "down") sound("down");
          else if (e.kind !== "miss") sound("hit");
        }
      } else if (e.kind !== "pulse") {
        const source = next.players[e.by];
        const d = distance(source, p);
        if (d < 28)
          sound(
            "shot",
            0.94,
            Math.min(0.29, 2.7 / (2 + d)),
            Math.sin(bearing(p, source) - state.yaw),
          );
        if (e.to === seat && e.damage) {
          sound("incoming");
          buzz("hurt");
        }
      }
    }
  }
  const session = openArena(gun, receive, toast, offline);
  function frame(t) {
    if (stopped) return;
    frameId = requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = clamp(t - previous, 1, 80);
    previous = t;
    if (t - tickAt >= 33) {
      session.step();
      tickAt = t;
    }
    if (!snap) return;
    const now = snap.now + Math.min(t - lastPacket, 300);
    ended = now >= snap.end;
    input.update(dt);
    const isPlaying = now >= snap.start && !ended && !me.dead;
    if (
      t - lastInput >= 54 ||
      ((state.tap || state.pulse || state.reload) && t - lastInput >= 32)
    ) {
      lastInput = t;
      session.send(state, t);
      if (isPlaying) state.tap = state.pulse = state.reload = false;
    }
    const { yaw, tilt } = state;
    const blend = 1 - Math.exp(-dt / 63);
    // Interpolate other operators. Predict our own movement against the same
    // cover geometry and smoothly converge to the authoritative coordinates.
    for (const p of ps) {
      const q = snap.players[p.id];
      p.x += (q.x - p.x) * blend;
      p.z += (q.z - p.z) * blend;
      p.yaw += angle(q.yaw - p.yaw) * blend;
      p.tilt += (q.tilt - p.tilt) * blend;
    }
    const target = snap.players[id];
    const beforeX = me.x,
      beforeZ = me.z;
    if (isPlaying) advance(me, state, dt * 0.001);
    // Ignore network corrections and pushing against walls when animating steps.
    const travel = Math.hypot(me.x - beforeX, me.z - beforeZ);
    gait += (travel * Math.PI) / 1.23;
    const follow = { ...target };
    if (isPlaying)
      advance(follow, state, Math.min(0.11, (t - lastPacket + 53) * 0.001));
    if (distance(me, target) > 2.2) {
      me.x = target.x;
      me.z = target.z;
    } else move(me, (follow.x - me.x) * blend, (follow.z - me.z) * blend);
    const motion = Math.min(1, travel / (dt * 0.0056));
    moveLag += (motion - moveLag) * blend;
    ads += ((state.ads && !me.dead ? 1 : 0) - ads) * (1 - Math.exp(-dt / 69));
    kick *= Math.exp(-dt / 88);
    const storm = weather(now - snap.start),
      w = hud.clientWidth,
      h = hud.clientHeight;
    if (!w || !h) return;
    wind(0.14 + Math.round(storm.intensity * 10) * 0.084);
    const view = {
      w,
      h,
      t,
      dt,
      ps,
      me,
      id,
      now,
      yaw,
      tilt,
      ads,
      kick,
      motion: moveLag,
      gait,
    };
    scene.draw({ ...view, storm: storm.intensity });
    weapon?.({
      ...view,
      gun,
      ...sway((yaw * 180) / Math.PI, (tilt * 180) / Math.PI, dt),
      shot: Math.max(0, t - lastShot),
      reload:
        me.reload > now
          ? clamp(1 - (me.reload - now) / weaponStats.reload, 0, 1)
          : 0,
      down: me.dead ? 1 : 0,
    });
    display.draw({ ...view, storm, room, snap, aim: state.ads, ended });
    board.hidden = !(showBoard || ended);
    if (
      !board.hidden &&
      (t - boardAt > 400 || board.dataset.tag !== (ended ? "end" : "live"))
    ) {
      leaderboard(snap, id, room, now, ended);
      boardAt = t;
    }
  }
  frameId = requestAnimationFrame(frame);
  return {
    status() {
      if (!snap) return "<p>Connecting to the arena…</p>";
      const a = snap.audit;
      return (
        "<p><strong>" +
        me.callsign +
        " · " +
        weaponStats.name +
        "</strong><br>First to 12 or lead when time runs out. Tap the timer for scores. Pulse clears snow and reveals rivals on radar. Recharge faster inside the orange ring.</p>" +
        (room < 0
          ? "<p>Local training with bots. Rejoin from the main menu to find a live game.</p>"
          : a
            ? "<p>AWS Cedar · " + a[0] + " allowed · " + a[1] + " denied</p>"
            : "")
      );
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frameId);
      input.stop();
      session.close();
      wind(0);
      board.removeEventListener("click", back);
    },
  };
}
