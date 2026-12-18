import { prefs } from "./preferences.js";

// Lightweight fallback for battery saver and multi-person tracking.
// Fill the entire connected silhouette once to avoid dark joints.
export function tintPose(c, pose, heat = false) {
  if (pose.down) return;
  const { points, top, bottom, cx, bx, radius: r } = pose;
  const body = new Path2D();
  function limb(a, b, width) {
    if (!a?.visible || !b?.visible) return;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    body.moveTo(a.x + Math.sin(angle) * width, a.y - Math.cos(angle) * width);
    body.arc(b.x, b.y, width, angle - Math.PI / 2, angle + Math.PI / 2);
    body.arc(a.x, a.y, width, angle + Math.PI / 2, angle + 1.5 * Math.PI);
    body.closePath();
  }
  const mid = { x: cx, y: top, visible: true };
  body.moveTo(cx - r, top);
  body.lineTo(cx + r, top);
  body.lineTo(bx + r * 0.82, bottom);
  body.lineTo(bx - r * 0.82, bottom);
  body.closePath();
  for (const n of [0, 1]) {
    limb(points[11 + n], points[13 + n], r * 0.29);
    limb(points[13 + n], points[15 + n], r * 0.21);
    limb(points[23 + n], points[25 + n], r * 0.41);
    limb(points[25 + n], points[27 + n], r * 0.29);
  }
  const face = points[0];
  if (face?.visible) {
    limb(mid, face, r * 0.25);
    body.moveTo(face.x + r * 0.45, face.y);
    body.ellipse(face.x, face.y, r * 0.45, r * 0.57, 0, 0, Math.PI * 2);
  }
  c.save();
  c.fillStyle = heat ? "#ff682695" : "#ff132c6e";
  c.fill(body);
  c.restore();
}

export function playerTag(c, p, now) {
  const { player, cx, bx, top, bottom, radius } = p;
  const x = (cx + bx) / 2;
  c.save();
  if (p.down) {
    const age = 1 - (player.immune - now) / 3000;
    if (age < 0.26)
      burst(
        c,
        x,
        top + (bottom - top) * 0.42,
        age * 3.8,
        "#ff4857",
        radius * 2,
      );
    tag(c, player.name + "  /  OUT", x, top + (bottom - top) * 0.4, "#ff9168");
  } else {
    const shield = player?.shieldEnd > now;
    tag(
      c,
      player ? player.name + (shield ? " · SHIELD" : "") : "TAP TO NAME",
      x,
      bottom + 12,
      shield ? "#70faff" : "#ff8993",
    );
  }
  c.restore();
}
function tag(c, s, x, y, color) {
  c.font = "bold 11px monospace";
  c.textAlign = "center";
  const w = c.measureText(s).width + 16;
  c.fillStyle = "#061421ed";
  c.fillRect(x - w / 2, y - 12, w, 18);
  c.fillStyle = color;
  c.fillText(s, x, y + 1);
}
export function burst(c, x, y, t, col = "#ff7938", size = 85) {
  if (t < 0 || t > 1 || prefs.quiet) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha = (1 - t) * 0.95;
  c.strokeStyle = col;
  c.lineWidth = 2;
  const radius = size * (0.2 + 0.8 * Math.sqrt(t));
  c.beginPath();
  c.arc(0, 0, radius * 0.74, 0, Math.PI * 2);
  c.stroke();
  if (!prefs.low) {
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      c.rotate(Math.PI / 8);
      c.moveTo(radius * 0.88, 0);
      c.lineTo(radius * (1.1 + (i % 3) * 0.13), 2);
    }
    c.stroke();
  }
  c.restore();
}
