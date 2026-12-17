import { burst } from "../gear.js";
import { context, sight, label, snowfall } from "../field.js";
import {
  GUNS,
  COVER,
  NAMES,
  RELAY,
  onRelay,
  bearing,
  distance,
  trace,
  clamp,
} from "./map.js";
import { GOAL, REST } from "./simulation.js";
const $ = (id) => document.getElementById(id);
const text = (el, v) => {
  if (el.textContent !== v) el.textContent = v;
};
const fmt = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const unit = (v) => clamp(v, 0, 1);
function dot(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function radar(me, ps, yaw, now) {
  const el = $("radar"),
    size = el.clientWidth;
  if (!size) return;
  const c = context(el, size, size),
    scale = size / 50;
  c.save();
  c.translate(size / 2, size / 2);
  c.scale(scale, scale);
  c.rotate(-yaw);
  c.translate(-me.x, -me.z);
  c.lineWidth = 0.6;
  c.strokeStyle = "#92bed277";
  c.strokeRect(-24, -24, 48, 48);
  c.fillStyle = "#92b1c459";
  for (const [x, z, w, d] of COVER) c.fillRect(x - w / 2, z - d / 2, w, d);
  c.beginPath();
  c.arc(RELAY.x, RELAY.z, RELAY.radius, 0, Math.PI * 2);
  c.strokeStyle = "#ff9952";
  c.stroke();
  for (const p of ps) {
    if (p.id === me.id || p.dead > now) continue;
    const d = distance(p, me);
    if (me.heat <= now && d > 14) continue;
    const factor = Math.min(1, 22 / d);
    dot(
      c,
      me.x + (p.x - me.x) * factor,
      me.z + (p.z - me.z) * factor,
      1.62,
      p.shield > now ? "#8ae4ff" : "#ff7538",
    );
  }
  c.restore();
  c.translate(size / 2, size / 2);
  c.scale(scale, scale);
  c.fillStyle = "#d5fbff38";
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-8, -24);
  c.lineTo(8, -24);
  c.fill();
  c.fillStyle = "#eaffff";
  c.beginPath();
  c.moveTo(0, -3.8);
  c.lineTo(2.5, 2.8);
  c.lineTo(0, 1.6);
  c.lineTo(-2.5, 2.8);
  c.fill();
}
export function leaderboard(snapshot, id, room, now, ended) {
  const order = [...snapshot.players].sort(
    (a, b) => b.score - a.score || a.deaths - b.deaths || b.hits - a.hits,
  );
  const rows = order
    .map(
      (p, i) =>
        '<div class="placement ' +
        (p.id === id ? "mine" : "") +
        '"><span>' +
        (i + 1) +
        "</span><b>" +
        p.callsign +
        (p.id === id ? " · YOU" : "") +
        "</b><span>" +
        (p.bot ? "BOT" : room < 0 ? "LOCAL" : "LIVE") +
        "</span><strong>" +
        p.score +
        "</strong><span>" +
        p.deaths +
        "</span></div>",
    )
    .join("");
  const you = order.find((p) => p.id === id);
  const summary = you.shots
    ? Math.round((100 * you.hits) / you.shots) + "% accuracy"
    : "No shots yet";
  const title = ended
    ? order[0].id === id
      ? "Victory"
      : order[0].callsign + " wins"
    : "Spiti Relay";
  const countdown = Math.max(0, Math.ceil((snapshot.end + REST - now) / 1000));
  const html =
    '<div class="label">' +
    (room < 0
      ? "LOCAL TRAINING"
      : "GLOBAL " + String(room + 1).padStart(2, "0")) +
    " &nbsp; / &nbsp; ROUND " +
    snapshot.round +
    "</div><h2>" +
    title +
    '</h2><div class="placement key"><span>#</span><b>CALLSIGN</b><span>TYPE</span><b>K</b><span>D</span></div>' +
    rows +
    "<p>" +
    summary +
    " · " +
    you.blocks +
    " blocked" +
    (snapshot.audit
      ? " · " + (snapshot.audit[0] + snapshot.audit[1]) + " Cedar checks"
      : "") +
    "</p>" +
    (ended
      ? "<p>Next round in " +
        countdown +
        's</p><button class="action" data-act="back">Main menu</button>'
      : '<button class="action primary" id="aBack">Resume</button>');
  const board = $("aBoard");
  // Replacing controls during a touch cancels the click, so keep the button mounted.
  if (board.dataset.tag !== (ended ? "end" : "live")) {
    board.innerHTML = '<div class="sheet">' + html + "</div>";
    board.dataset.tag = ended ? "end" : "live";
  } else {
    const sheet = board.firstChild,
      button = sheet.lastElementChild;
    const content = document.createElement("template");
    content.innerHTML = html;
    content.content.lastElementChild.remove();
    sheet.replaceChildren(content.content, button);
  }
}
export function makeDisplay() {
  const score = $("aScore"),
    health = $("aHealth"),
    ammo = $("aAmmo"),
    pulse = $("aPulse");
  const feed = $("aFeed"),
    intro = $("aIntro"),
    weather = $("weather"),
    conn = $("connection");
  let hit = -1e5,
    hurt = -1e5,
    by = -1,
    attacker = "",
    result,
    down = -1e5,
    elimination,
    join = -1e5,
    shown = -1e5;
  const reset = (t, id) => {
    hit = hurt = down = -1e5;
    feed.textContent = "";
    intro.innerHTML =
      "<strong>SPITI RELAY &nbsp; / &nbsp; " +
      id +
      "</strong><span>" +
      (matchMedia("(pointer:coarse)").matches
        ? "Stick to move · Hold fire and drag to aim"
        : "WASD to move · Arrows to look · Space to fire") +
      "</span>";
    join = t;
  };
  function event(e, id, t, players) {
    if (e.by === id && e.to >= 0) {
      hit = t;
      result = e;
    }
    if (e.to === id && e.damage) {
      hurt = t;
      by = e.by;
      attacker = players[e.by]?.callsign;
    }
    if (e.kind === "down") {
      feed.textContent =
        players[e.by].callsign + "  ›  " + players[e.to].callsign;
      shown = t;
      if (e.by === id) {
        down = t;
        elimination = players[e.to].callsign;
      }
    }
  }
  function draw({
    w,
    h,
    t,
    me,
    ps,
    yaw,
    tilt,
    now,
    ads,
    kick,
    storm,
    room,
    snap,
    aim,
    ended,
  }) {
    const gun = GUNS[me.gun],
      heat = me.heat > now,
      dead = me.dead > now,
      charging = onRelay(me);
    const seconds = Math.ceil(
      Math.max(0, snap.end - Math.max(now, snap.start)) / 1000,
    );
    text(score.querySelector("strong"), fmt(seconds));
    text(score.querySelector("span"), me.score + " / " + GOAL + " KILLS");
    const real = ps.filter((p) => !p.bot).length;
    text(
      conn,
      room < 0
        ? "LOCAL · BOTS"
        : real +
            " LIVE · " +
            (ps.length - real) +
            " BOT" +
            (ps.length - real === 1 ? "" : "S"),
    );
    conn.classList.toggle("offline", room < 0);
    text(health, "+ " + me.hp);
    health.style.setProperty("--hp", me.hp + "%");
    health.classList.toggle("low", me.hp < 31);
    text(ammo, me.mag + " / " + gun.mag);
    ammo.classList.toggle("low", me.mag <= Math.ceil(gun.mag * 0.2));
    ammo.dataset.gun = gun.name;
    text(
      pulse.querySelector("span"),
      heat
        ? "Active"
        : me.charge > now
          ? Math.ceil((me.charge - now) / 1000) + "s"
          : "Pulse",
    );
    pulse.classList.toggle("on", heat);
    $("aAim").classList.toggle("on", aim);
    $("aReload").classList.toggle("on", me.reload > now);
    const weatherText =
      now < snap.start || dead
        ? ""
        : heat
          ? (me.shield > now ? "SHIELDED" : "THERMAL") +
            "  " +
            (((me.shield > now ? me.shield : me.heat) - now) * 0.001).toFixed(
              1,
            ) +
            "s"
          : charging
            ? "RELAY  /  2.5× CHARGE"
            : me.shield > now
              ? "SPAWN SHIELD"
              : storm.warning
                ? "STORM IN " + storm.seconds + "s"
                : storm.intensity > 0.1
                  ? "WHITEOUT  /  PULSE"
                  : "";
    text(weather, weatherText);
    weather.classList.toggle("active", heat || charging);
    intro.hidden = t - join > 5200 || dead || ended;
    feed.hidden = t - shown > 2650 || ended;
    radar(me, ps, yaw, now);
    const c = context($("air"), w, h),
      cx = w / 2,
      cy = h / 2;
    snowfall(c, w, h, t, storm.intensity * (heat ? 0.1 : 1));
    const pain = unit(1 - (t - hurt) / 630);
    const vignette = c.createRadialGradient(cx, cy, h * 0.11, cx, cy, h * 0.56);
    vignette.addColorStop(0, "#020d1a00");
    vignette.addColorStop(
      1,
      pain
        ? "rgba(210,42,21," + (0.15 + 0.56 * pain) + ")"
        : heat
          ? "#0081998f"
          : "#081b30a1",
    );
    c.fillStyle = vignette;
    c.fillRect(0, 0, w, h);
    if (ended) return;
    if (dead) {
      c.fillStyle = "#0c192588";
      c.fillRect(0, 0, w, h);
      label(
        c,
        me.callsign + "  /  ELIMINATED BY " + (attacker || "STORM"),
        cx,
        cy - 17,
        15,
        "#ff9565",
      );
      label(c, "BACK IN " + Math.ceil((me.dead - now) / 1000), cx, cy + 17, 14);
      return;
    }
    if (now < snap.start) {
      label(
        c,
        "DEPLOY IN " + Math.ceil((snap.start - now) / 1000),
        cx,
        cy - 63,
        15,
        "#8defff",
      );
    }
    const victim = trace(me, ps, yaw, tilt, now).victim;
    const confirm = unit(1 - (t - hit) / 315);
    sight(c, cx, cy, !!victim, kick, ads, confirm, result?.kind);
    burst(
      c,
      cx,
      cy,
      (t - hit) / 315,
      result?.kind === "block" ? "#8efaff" : "#ff7938",
      result?.kind === "down" ? 90 : 38,
    );
    if (pain && ps[by]) {
      c.save();
      c.translate(cx, cy);
      c.rotate(bearing(me, ps[by]) - yaw);
      c.strokeStyle = "rgba(243,62,32," + pain + ")";
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, 49, -2.05, -1.09);
      c.stroke();
      c.restore();
    }
    if (t - down < 1300)
      label(c, "+1  /  " + elimination, cx, cy - 64, 14, "#ff976a");
    else if (confirm)
      label(
        c,
        result.kind === "block" ? "SHIELD" : "−" + result.damage,
        cx + 32,
        cy - 34,
        12,
        result.kind === "block" ? "#7eefff" : "#fff",
      );
    if (me.reload > now) {
      label(c, "RELOADING", cx, cy + 65, 11);
      c.fillStyle = "#7ff4fc";
      c.fillRect(
        cx - 39,
        cy + 75,
        78 * (1 - (me.reload - now) / gun.reload),
        3,
      );
    }
  }
  return { reset, event, draw };
}
