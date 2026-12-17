import { gear, burst } from "./gear.js";
import { paintThermal } from "./thermal.js";
import { prefs } from "./preferences.js";
import { project, onTarget, VestTracker } from "./pose.js";
import { weather, rules as R } from "./rules.js";
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function context(canvas, w, h) {
  const d = Math.min(
    window.devicePixelRatio || 1,
    prefs.low ? 1 : 1.65,
    Math.sqrt(1600000 / (w * h)),
  );
  if (
    canvas.width !== Math.round(w * d) ||
    canvas.height !== Math.round(h * d)
  ) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
const snow = Array.from({ length: 255 }, () => [
  Math.random(),
  Math.random(),
  0.25 + Math.random() * 0.85,
]);
export function snowfall(c, w, h, t, v = 0, menu = false) {
  c.save();
  c.strokeStyle = "#f1fbff";
  c.lineCap = "round";
  const count = menu
    ? 65
    : 30 + Math.round((prefs.quiet || prefs.low ? 80 : 220) * v);
  for (let i = 0; i < count; i++) {
    const [a, b, s] = snow[i];
    const x =
      (a * w +
        (w - ((t * s * (0.045 + v * 0.34)) % w)) +
        Math.sin(t * 0.0011 + i) * 11 +
        w) %
      w;
    const y = (b * h + t * s * (0.042 + v * 0.07)) % h;
    c.globalAlpha = s * (menu ? 0.43 : 0.45 + v * 0.4);
    c.lineWidth = 1.85 * s;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - s * (1 + v * 24), y + s * (1 + v * 5));
    c.stroke();
  }
  c.restore();
}
export function label(c, msg, x, y, size = 13, color = "#fff", bg = true) {
  c.save();
  c.font = "bold " + size + "px ui-monospace, monospace";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const w = c.measureText(msg).width;
  if (bg) {
    c.fillStyle = "#07121ad6";
    c.fillRect(x - w / 2 - 9, y - size * 0.5 - 6, w + 18, size + 12);
  }
  c.fillStyle = color;
  c.shadowColor = "black";
  c.shadowBlur = 3;
  c.fillText(msg, x, y + 0.5);
  c.restore();
}
export function sight(c, x, y, lock, kick, ads, confirm, outcome) {
  c.save();
  c.translate(x, y);
  const col = lock ? "#ff6f2c" : "#fff";
  c.lineCap = "round";
  c.shadowColor = "#000";
  c.shadowBlur = 3;
  c.fillStyle = ads > 0.5 ? "#ff3816" : col;
  c.beginPath();
  c.arc(0, 0, ads > 0.5 ? 2.6 : 2, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    if (ads < 0.65) {
      const r = 7 + kick * 12;
      c.lineWidth = 2;
      c.strokeStyle = col;
      c.beginPath();
      c.moveTo(0, r);
      c.lineTo(0, r + 8);
      c.stroke();
    }
    if (confirm > 0) {
      c.strokeStyle =
        outcome === "block"
          ? "#85e5fc"
          : outcome === "down"
            ? "#ff5d28"
            : "white";
      c.globalAlpha = clamp(confirm * 2);
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(6, 6);
      c.lineTo(15, 15);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
  c.restore();
}
function mark(c, p, thermal, masked) {
  const { cx, bx, radius: r, top, bottom } = p;
  c.save();
  c.strokeStyle = thermal ? "#ffc569" : "#ffffffb0";
  c.lineWidth = 1.6;
  if (thermal && !masked) {
    const grad = c.createLinearGradient(cx - r, top, cx + r, bottom);
    grad.addColorStop(0, "#ff230099");
    grad.addColorStop(0.5, "#ffcb55cc");
    grad.addColorStop(1, "#ff230080");
    c.fillStyle = grad;
    c.shadowColor = "#ff722b";
    c.shadowBlur = 15;
    c.beginPath();
    c.moveTo(cx - r, top);
    c.lineTo(cx + r, top);
    c.lineTo(bx + r * 0.8, bottom);
    c.lineTo(bx - r * 0.8, bottom);
    c.closePath();
    c.fill();
  }
  for (const dir of [-1, 1])
    for (const s of [-1, 1]) {
      const x = (s < 0 ? cx : bx) + dir * r * 1.1,
        y = s < 0 ? top - r * 0.12 : bottom + r * 0.12,
        l = Math.min(r * 0.38, 18);
      c.beginPath();
      c.moveTo(x - dir * l, y);
      c.lineTo(x, y);
      c.lineTo(x, y - s * l);
      c.stroke();
    }
  c.restore();
}
function plate(c, x, y, r, thermal) {
  c.save();
  c.translate(x, y);
  c.scale(r / 50, r / 50);
  c.fillStyle = "#17243066";
  c.beginPath();
  c.ellipse(0, 102, 66, 8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#202c35";
  c.fillRect(-6, 0, 12, 101);
  c.fillRect(-34, 95, 68, 7);
  c.fillStyle = "#788996";
  c.fillRect(-4, 0, 3, 94);
  c.shadowColor = thermal ? "#ff5829" : "#18202988";
  c.shadowBlur = thermal ? 25 : 5;
  for (const [radius, col] of [
    [53, "#1c2b36"],
    [48, "#e2e4db"],
    [43, "#263340"],
    [34, "#eff1e6"],
    [30, "#243848"],
    [21, "#e4e9e2"],
    [17, "#ff5d23"],
    [6, "#9e2e0a"],
  ]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
    c.shadowBlur = 0;
  }
  c.restore();
}
const bg = new Image();
export function preloadRange() {
  bg.src = "/range.webp";
}
function range(c, w, h, elapsed, thermal, zoom) {
  const scale =
    Math.max(w / (bg.naturalWidth || 1), h / (bg.naturalHeight || 1)) * zoom;
  const iw = bg.naturalWidth * scale,
    ih = bg.naturalHeight * scale;
  if (bg.naturalWidth) c.drawImage(bg, (w - iw) / 2, (h - ih) / 2, iw, ih);
  const s = Math.min(w, h),
    k = elapsed * 0.001;
  const radius = s * 0.063 * zoom;
  return Array.from({ length: 3 }, (_, i) => {
    const x =
      w *
      (0.5 +
        ((i - 1) * 0.257 + Math.sin(k * (0.92 + i * 0.23) + i * 2.3) * 0.092) *
          Math.min(zoom, 1.1));
    const y =
      h *
      (0.455 +
        0.07 * Math.sin(k * 0.89 + i * 3.92) * zoom -
        (i === 2 ? 0.055 : 0));
    plate(c, x, y, radius, thermal);
    return { x, y, r: radius };
  });
}

export class Field {
  constructor(video, fx, layer) {
    this.video = video;
    this.fx = fx;
    this.layer = layer;
    this.reset();
  }
  reset() {
    this.sent = -1e6;
    this.impact = -1e6;
    this.hurt = -1e6;
    this.ads = 0;
    this.recoil = 0;
    this.aim = false;
    this.pointer = null;
    this.lock = false;
    this.targets = [];
    this.tracker = new VestTracker();
    this.target = undefined;
    this.killAt = -1e6;
  }
  draw({ w, h, t, dt, now, r, p, seat, cam, drawWeapon }) {
    const c = context(this.fx, w, h),
      f = context(this.layer, w, h);
    const elapsed = Math.max(0, now - r.start),
      storm = weather(elapsed);
    const thermal = p.thermalEnd > now,
      down = p.immune > now;
    const small = Math.min(w, h) < 520;
    const v = thermal ? storm.intensity * 0.12 : storm.intensity;
    const reload = clamp(1 - (p.reloadAt - now) / R.reload);
    const loading = p.reloadAt > now;
    this.ads +=
      ((this.aim && !loading && !down ? 1 : 0) - this.ads) *
      (1 - Math.exp(-dt * 0.018));
    this.recoil *= Math.exp(-dt * 0.014);
    const kick = this.recoil * (prefs.quiet ? 0.3 : 1),
      zoom = 1 + this.ads * 0.42;
    const x = (this.pointer?.x ?? 0.5) * w,
      y = (this.pointer?.y ?? 0.5) * h - kick * (this.ads > 0.5 ? 5 : 12);
    const live = now >= r.start && !down && now < r.end;
    let note = "";
    if (cam) {
      cam.sample(t, thermal);
      this.video.style.setProperty("--zoom", zoom);
      this.video.style.filter = thermal
        ? "grayscale(1) contrast(1.4) brightness(.65)"
        : "none";
      this.targets = cam.fresh(t)
        ? project(
            cam.poses,
            this.video.videoWidth,
            this.video.videoHeight,
            w,
            h,
            zoom,
            cam.mirror,
          )
        : [];
      this.tracker.update(this.targets, r.players, seat, now, cam.at);
      const group = r.players.length > 2;
      const aligned = this.targets.filter((q) => onTarget([q], x, y));
      const aim = aligned.length === 1 ? aligned[0] : null;
      this.lock =
        !!aim &&
        !aim.down &&
        (group ? !!aim.player : this.targets.length === 1);
      this.target = this.lock ? aim.id : undefined;
      if (group) {
        for (const q of this.targets) gear(f, q, now, thermal);
        if (!this.targets.length) note = "FRAME A PLAYER";
        else if (this.targets.some((q) => !q.player))
          note = "TAP A VEST TO CYCLE NAMES";
      } else if (this.targets.length === 1) {
        // A new pulse may start just before the next camera frame.
        // Keep the lock brackets steady until its mask arrives.
        const useMask = thermal && !!cam.worker && cam.canMask && !prefs.low;
        if (useMask && !this.targets[0].down)
          paintThermal(f, cam, w, h, zoom, this.targets[0]);
        const tracked = this.targets[0];
        if (!tracked.down) mark(f, tracked, thermal, useMask);
        if (r.mode === "duel") gear(f, tracked, now, thermal);
      } else
        note =
          this.targets.length > 1
            ? "MULTIPLE PEOPLE • HOLD FIRE"
            : "AIM AT TORSO";
      if (cam.failure) note = cam.failure;
    } else {
      const plates = range(f, w, h, elapsed, thermal, zoom);
      this.lock = plates.some((p) => Math.hypot(x - p.x, y - p.y) < p.r * 1.05);
    }
    if (live && v > 0) {
      f.fillStyle = "rgba(214,236,246," + v * 0.43 + ")";
      f.fillRect(0, 0, w, h);
      const frost = f.createRadialGradient(
        w * 0.5,
        h * 0.5,
        0,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.6,
      );
      frost.addColorStop(0, "#dff5ff00");
      frost.addColorStop(1, "rgba(201,235,250," + v * 0.88 + ")");
      f.fillStyle = frost;
      f.fillRect(0, 0, w, h);
    }
    if (thermal) {
      f.fillStyle = "#00587544";
      f.fillRect(0, 0, w, h);
    }
    snowfall(f, w, h, t, v);
    drawWeapon?.({
      w,
      h,
      t,
      ads: this.ads,
      aimPoint: this.pointer,
      kick,
      shot: t - this.sent,
      reload,
      down: down ? 1 : 0,
    });
    if (t - this.hurt < 430 || p.shieldEnd > now) {
      const guard = p.shieldEnd > now;
      c.save();
      c.globalAlpha = guard ? 0.78 : clamp(1 - (t - this.hurt) / 430);
      const g = c.createRadialGradient(
        w / 2,
        h / 2,
        0,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.59,
      );
      g.addColorStop(0.24, "#0000");
      g.addColorStop(1, guard ? "#4cedff" : "#ff2908");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.restore();
    }
    if (live) {
      burst(
        c,
        x,
        y,
        (t - this.impact) / 340,
        this.outcome === "block" ? "#7efbff" : "#ff8542",
        this.outcome === "down" ? 98 : 42,
      );
      if (t - this.killAt < 1700)
        label(c, this.killText, w / 2, h * 0.31, 13, "#ffb887");
      sight(
        c,
        x,
        y,
        this.lock,
        kick,
        this.ads,
        1 - (t - this.impact) / 245,
        this.outcome,
      );
      if (t - this.impact < 370)
        label(
          c,
          this.outcome === "down"
            ? "ELIMINATED"
            : this.outcome === "block"
              ? "BLOCKED"
              : cam && r.mode === "duel"
                ? "-" + this.damage
                : "+1",
          x + 46,
          y - 30 - (t - this.impact) * 0.04,
          16,
          "#ffbc87",
          false,
        );
      if (loading)
        label(
          c,
          "RELOADING  " + ((p.reloadAt - now) / 1000).toFixed(1),
          w / 2,
          h * 0.64,
          12,
        );
      else if (note) label(c, note, w / 2, h * 0.64, small ? 10 : 12);
      const status = thermal
        ? (p.shieldEnd > now ? "FROST GUARD" : "THERMAL") +
          "  " +
          (
            ((p.shieldEnd > now ? p.shieldEnd : p.thermalEnd) - now) /
            1000
          ).toFixed(1)
        : storm.warning
          ? "WHITEOUT IN " + storm.seconds + "s"
          : storm.intensity > 0
            ? "WHITEOUT"
            : "";
      if (status)
        label(
          c,
          status,
          w / 2,
          small ? 82 : 104,
          small ? 10 : 13,
          thermal ? "#ffb080" : "#a7eaff",
        );
    } else if (now < r.start || down) {
      c.fillStyle = "#06172475";
      c.fillRect(0, 0, w, h);
      const seconds = Math.ceil(((down ? p.immune : r.start) - now) / 1000);
      label(
        c,
        down
          ? p.name +
              "  /  ELIMINATED BY " +
              (r.players[p.killer]?.name ?? "RIVAL")
          : r.mode === "duel"
            ? "FIRST TO 3"
            : "GET READY",
        w / 2,
        h * 0.5 - 49,
        12,
        "#a8ebff",
      );
      if (down) label(c, "RESPAWN", w / 2, h * 0.5 + 62, 11);
      c.font = '900 78px "Barlow Condensed"';
      c.textAlign = "center";
      c.fillStyle = "#fff";
      c.fillText(Math.min(3, seconds), w / 2, h * 0.5 + 35);
    }
    return storm.intensity;
  }
}
