import { context, snowfall, sight, label } from "./field.js";
import { burst } from "./gear.js";
import { delta, sighted } from "./ground.js";
import { prefs } from "./preferences.js";
import { weather, rules } from "./rules.js";

const ice = "#8bf4ff",
  fire = "#ff8947";
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

// Cache the detailed visor and vest, then composite a few visible avatars.
// Markers are projections of game seats, never labels attached to bystanders.
function suit(color) {
  const canvas = document.createElement("canvas");
  canvas.width = 144;
  canvas.height = 216;
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  c.fillStyle = "#081925f5";
  c.strokeStyle = color;
  c.lineWidth = 1.4;
  const poly = (points) => {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fill();
    c.stroke();
  };
  poly([
    [23, 36],
    [12, 41],
    [5, 58],
    [7, 76],
    [16, 74],
    [21, 57],
    [21, 81],
    [51, 81],
    [51, 57],
    [56, 74],
    [65, 76],
    [67, 58],
    [60, 41],
    [49, 36],
  ]);
  poly([
    [20, 40],
    [29, 37],
    [36, 44],
    [43, 37],
    [52, 40],
    [49, 69],
    [36, 75],
    [23, 69],
  ]);
  poly([
    [21, 23],
    [23, 12],
    [29, 7],
    [43, 7],
    [49, 12],
    [51, 23],
    [47, 34],
    [36, 39],
    [25, 34],
  ]);
  c.fillStyle = color;
  c.fillRect(20, 18, 32, 3);
  poly([
    [25, 23],
    [47, 23],
    [44, 28],
    [28, 28],
  ]);
  c.fillStyle = "#54748c";
  c.fillRect(27, 46, 18, 8);
  for (let n = 0; n < 3; n++) c.fillRect(25 + n * 8, 58, 6, 10);
  c.fillStyle = color;
  c.fillRect(32, 49, 8, 2);
  c.fillRect(21, 79, 30, 2);
  c.globalAlpha = 0.8;
  c.fillRect(26, 85, 20, 2);
  c.globalAlpha = 0.5;
  c.fillRect(31, 91, 10, 2);
  return canvas;
}
// Keep the end of a username visible, including duplicate-name suffixes.
// Fit the full label inside its slot on small portrait screens.
function nameplate(c, name, x, y, scale, color) {
  const size = clamp(scale + 1, 9, 12);
  c.font = "bold " + size + "px monospace";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const max = Math.min(scale * 14 - 10, 110),
    width = Math.min(c.measureText(name).width, max);
  c.fillStyle = "#071521e8";
  c.fillRect(x - width / 2 - 5, y - size / 2 - 3, width + 10, size + 6);
  c.fillStyle = color;
  c.fillText(name, x, y + 0.5, max);
}
export function createView(root) {
  const $ = (id) => document.getElementById(id),
    radar = $("gRadar");
  const suits = [suit(fire), suit(ice)];
  const stride = new Image();
  stride.src = "/stride.webp";
  const steps = new Map();
  let radarAt = 0,
    lastDraw = 0;
  const focusScale = new Map();
  let samples = 0,
    elapsed = 0,
    quality = 0;
  // Keep the reticle and text crisp. Only scale the scene and rifle after
  // sustained slow frames, never during map/score overlays or tab switches.
  const sceneDensity = [1.65, 1.3, 1];
  const rifleDensity = [1.35, 1.1, 0.9];
  const update = (id, s) => {
    const el = $(id);
    if (el.textContent !== s) el.textContent = s;
  };
  function drawMap(t, game, me, yaw, focus) {
    if (t - radarAt < 100) return;
    radarAt = t;
    const size = radar.clientWidth;
    if (!size) return;
    const c = context(radar, size, size),
      half = size / 2;
    if (me.x == null) {
      label(c, "GPS ?", half, half, 12);
      return;
    }
    c.save();
    c.translate(half, half);
    const scale =
      (half - 12) /
      Math.max(
        40,
        ...game.players
          .filter((q) => q.x != null)
          .map((q) => Math.hypot(q.x - me.x, q.y - me.y)),
      );
    c.lineWidth = 1;
    c.strokeStyle = "#96ddff55";
    for (let i = 1; i <= 3; i++) {
      c.beginPath();
      c.arc(0, 0, (i * (half - 7)) / 3, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "#f1faff";
    c.textAlign = "center";
    c.font = "bold 10px monospace";
    c.fillText("N", 0, -half + 11);
    c.save();
    c.rotate((yaw * Math.PI) / 180);
    c.fillStyle = "#83e4ff33";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-0.54 * half, -0.76 * half);
    c.lineTo(0.54 * half, -0.76 * half);
    c.fill();
    c.restore();
    for (const q of game.players) {
      if (q.x == null || !q.alive || q.id === me.id) continue;
      const x = (q.x - me.x) * scale,
        y = -(q.y - me.y) * scale;
      c.fillStyle = game.teams && q.team === me.team ? ice : fire;
      c.beginPath();
      c.arc(x, y, size > 200 ? 4 : 2.5, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(0, 0, 4, 0, Math.PI * 2);
    c.fill();
    if (focus?.x != null && focus.alive) {
      const x = (focus.x - me.x) * scale,
        y = -(focus.y - me.y) * scale;
      c.strokeStyle = "#fff";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, 9, 0, Math.PI * 2);
      c.stroke();
      if (size > 150)
        label(
          c,
          focus.name,
          clamp(x, 65 - half, half - 65),
          y > half - 40 ? y - 22 : y + 22,
          11,
        );
    }
    c.restore();
  }
  return function draw(t, game, me, view, weapon) {
    const {
      yaw,
      pitch,
      now,
      marks,
      shotAt,
      hurtAt,
      impactAt,
      killAt,
      blocked,
      heat,
      reloadAt,
      ammo,
      charge,
    } = view;
    const w = root.clientWidth,
      h = root.clientHeight;
    if (!w || !h) return;
    const dt = t - lastDraw;
    if (!prefs.low && !view.reading && dt > 0 && dt < 150) {
      elapsed += dt;
      if (++samples === 90) {
        const mean = elapsed / samples;
        if (mean > 24 && quality < 2) quality++;
        else if (mean < 17.5 && quality > 0) quality--;
        samples = elapsed = 0;
      }
    }
    const c = context($("field"), w, h, sceneDensity[quality]),
      fx = context($("fx"), w, h);
    const scale = Math.min(w / 74, h / 40),
      cx = w / 2,
      cy = h / 2;
    const lock = sighted(marks, yaw, pitch);
    const ease = prefs.quiet ? 1 : -Math.expm1((lastDraw - t) / 60);
    lastDraw = t;
    const thermal = heat > now;
    const storm = weather(now - game.start);
    const snow = storm.intensity * (thermal ? 0.1 : 1);
    c.fillStyle = thermal ? "#063a5185" : "#04142647";
    c.fillRect(0, 0, w, h);
    drawMap(t, game, me, yaw, view.byId.get(view.focus));
    let guide = null,
      cost = Infinity;
    if (me.x != null) {
      for (const q of marks) {
        const dx = delta(q.yaw - yaw),
          x = cx + dx * scale,
          y = cy + (pitch - q.pitch) * scale;
        const weight =
          q.id === view.focus ? -1 : Math.abs(dx) + Math.abs(pitch - q.pitch);
        if (weight < cost) {
          guide = q;
          cost = weight;
        }
        if (x < -50 || x > w + 50 || y < -50 || y > h + 50) continue;
        const p = view.byId.get(q.id);
        const focused = lock === q;
        const selected = view.focus === q.id;
        const old = focusScale.get(q.id) || 0;
        const emphasis = old + (Number(focused || selected) - old) * ease;
        focusScale.set(q.id, emphasis);
        const s = scale * (7.15 + 1.25 * emphasis);
        if (!focused && !selected) {
          // Keep the outer controls and minimap readable.
          if (
            (x < Math.max(106, h * 0.25) && y < Math.min(165, h * 0.28) + 20) ||
            (x > w - 72 && y < 65)
          )
            continue;
          if (y > h - 88 && (x < 80 || x > w - 94)) continue;
        }
        // Rounded positions can only suggest movement. Keep the actual target
        // at its server slot and animate the rig, never the hit box.
        if (stride.naturalWidth) {
          let step = steps.get(q.id);
          if (!step) {
            step = { x: p.x, y: p.y, until: 0 };
            steps.set(q.id, step);
          }
          if (p.x !== step.x || p.y !== step.y) {
            step.x = p.x;
            step.y = p.y;
            step.until = t + 1250;
          }
          const frame =
            !prefs.quiet && t < step.until
              ? (Math.floor(t / 65) + q.id) % 16
              : 16;
          c.drawImage(
            stride,
            (frame % 5) * 128,
            Math.floor(frame / 5) * 192,
            128,
            192,
            x - s / 3,
            y - s * 0.5,
            (s * 2) / 3,
            s,
          );
        } else {
          c.drawImage(
            suits[Number(p.shield)],
            x - s / 3,
            y - s * 0.55,
            (s * 2) / 3,
            s,
          );
        }
        c.fillStyle = "#081b28";
        c.fillRect(x - s * 0.3, y + s * 0.48, 0.6 * s, 4);
        c.fillStyle = p.shield ? ice : fire;
        c.fillRect(x - s * 0.3, y + s * 0.48, 0.006 * s * p.hp, 4);
        if (selected) {
          c.strokeStyle = ice;
          c.lineWidth = 1.5;
          c.strokeRect(x - s * 0.35, y - s * 0.53, s * 0.7, s * 1.05);
        }
        if (!focused)
          nameplate(
            c,
            q.name,
            x,
            y - s * 0.59 - 3,
            scale,
            selected || p.shield ? ice : "#fff",
          );
      }
      if (lock)
        label(
          fx,
          lock.name +
            "  /  " +
            (lock.metres < 10 ? "NEAR" : "~" + lock.metres + "m"),
          cx,
          cy - 5.4 * scale,
          12,
          "#ffbe90",
        );
    }
    if (snow > 0) {
      c.fillStyle = "rgba(205,229,255," + snow * 0.4 + ")";
      c.fillRect(0, 0, w, h);
    }
    snowfall(c, w, h, t, snow);
    const kick = prefs.quiet ? 0 : Math.exp(-Math.max(0, t - shotAt) / 100);
    if (weapon) {
      weapon({
        w,
        h,
        t,
        kick,
        ads: 0,
        ...view.sway,
        densityCap: rifleDensity[quality],
        shot: Math.max(0, t - shotAt),
        reload: reloadAt > now ? 1 - (reloadAt - now) / rules.reload : 0,
        down: 0,
      });
    }
    sight(
      fx,
      cx,
      cy,
      !!lock,
      kick,
      0,
      1 - (t - impactAt) / 240,
      blocked ? "block" : "tag",
    );
    burst(fx, cx, cy, (t - impactAt) / 310, blocked ? ice : fire, 42);
    if (t - impactAt < 255 && !blocked) {
      label(
        fx,
        "−" + view.damage,
        cx + 34,
        cy - 18 - (prefs.quiet ? 0 : (t - impactAt) * 0.075),
        14,
        "#ffc89a",
        false,
      );
    }
    const pulseAge = now - (heat - rules.thermal);
    if (thermal && pulseAge < rules.shield) {
      if (!prefs.quiet && pulseAge < 480)
        burst(fx, cx, cy, pulseAge / 480, ice, Math.min(w, h) * 0.62);
      fx.strokeStyle = "#8df6ff99";
      fx.lineWidth = 7;
      fx.strokeRect(0, 0, w, h);
    }
    if (t - killAt < 800) burst(fx, cx, cy, (t - killAt) / 730, ice, 99);
    if (t - hurtAt < 380 && !prefs.quiet) {
      fx.strokeStyle = "rgba(255,78,46," + (0.8 - (t - hurtAt) / 480) + ")";
      fx.lineWidth = 20;
      fx.strokeRect(0, 0, w, h);
    }
    const countdown = Math.ceil((game.start - now) / 1000);
    // The cue points to a virtual slot. It never selects or fires at a player.
    let cue = "";
    if (guide && (!lock || (guide.id === view.focus && guide !== lock))) {
      const turn = delta(guide.yaw - yaw),
        tilt = guide.pitch - pitch;
      const dir =
        Math.abs(turn) > 3.1
          ? turn < 0
            ? "← LEFT"
            : "RIGHT →"
          : tilt > 0
            ? "↑ UP"
            : "↓ DOWN";
      cue = dir + "  ·  " + guide.name;
    }
    const message =
      me.x == null
        ? "GPS STALE · FIND CLEAR SKY"
        : countdown > 0
          ? "START IN " + countdown
          : reloadAt > now
            ? "RELOADING"
            : t - impactAt < 400 && blocked
              ? "BLOCKED"
              : thermal
                ? pulseAge < rules.shield
                  ? "FROST GUARD"
                  : "THERMAL"
                : storm.warning
                  ? "STORM IN " + storm.seconds + "s"
                  : !marks.length
                    ? "WAITING FOR GPS"
                    : cue
                      ? cue
                      : t - view.entered < 5200
                        ? "TURN OR SWIPE TO AIM"
                        : "";
    if (message) label(fx, message, cx, cy + Math.min(70, h * 0.21), 11, ice);
    update("gAmmo", ammo + " / 24");
    update("gHealth", "+ " + me.hp);
    update(
      "gPulseText",
      thermal
        ? "Active"
        : charge > now
          ? Math.ceil((charge - now) / 1000) + "s"
          : "",
    );
    update(
      "gHeading",
      Math.round((yaw + 360) % 360) +
        "° · " +
        (view.absolute ? "COMPASS" : "SWIPE"),
    );
  };
}
