import { prefs } from "./preferences.js";

export function gear(c, p, now, heat) {
  const { cx, top, radius: r, bottom, bx, points, player } = p;
  const h = bottom - top,
    x = (bx + cx) / 2;
  const accent =
    player?.shieldEnd > now ? "#70faff" : heat ? "#ffaf42" : "#ff773c";
  c.save();
  c.translate(x, top);
  if (p.down) {
    const age = 1 - (player.immune - now) / 3000;
    if (age < 0.26 && !prefs.quiet)
      burst(c, 0, h * 0.42, age * 3.8, accent, r * 2);
    tag(c, player.name + "  /  OUT", 0, h * 0.4, "#ff9168");
    c.restore();
    return;
  }
  c.rotate(Math.atan2(cx - bx, h));
  c.scale(r, h);
  c.fillStyle = heat ? "#ad450994" : "#122636c9";
  c.strokeStyle = accent;
  c.lineWidth = 0.025;
  c.beginPath();
  for (const [a, b] of [
    [-0.97, 0.05],
    [-0.48, -0.04],
    [-0.25, 0.16],
    [0.25, 0.16],
    [0.48, -0.04],
    [0.97, 0.05],
    [0.8, 0.34],
    [0.91, 0.95],
    [0, 1.03],
    [-0.91, 0.95],
    [-0.8, 0.34],
  ])
    c.lineTo(a, b);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#060e18b0";
  c.fillRect(-0.7, 0.31, 1.4, 0.3);
  for (let i = -1; i <= 1; i++) {
    c.fillStyle = "#456079";
    c.fillRect(i * 0.51 - 0.22, 0.67, 0.44, 0.24);
    c.fillStyle = "#88a6b9";
    c.fillRect(i * 0.51 - 0.22, 0.67, 0.44, 0.04);
  }
  c.fillStyle = accent;
  for (let j = -1; j <= 1; j++) c.fillRect(j * 0.19 - 0.055, 0.39, 0.11, 0.13);
  c.restore();
  // Anchor the helmet to the nose, leaving the lower face clear.
  const nose = points[0];
  if (nose?.visible) {
    c.save();
    c.translate(nose.x, nose.y);
    c.scale(r * 0.57, r * 0.57);
    c.rotate(
      Math.atan2(points[12].y - points[11].y, points[12].x - points[11].x) +
        (points[12].x < points[11].x ? Math.PI : 0),
    );
    c.fillStyle = "#132635";
    c.strokeStyle = "#9ab8c8";
    c.lineWidth = 0.05;
    c.beginPath();
    c.arc(0, -0.28, 1, Math.PI, 2 * Math.PI);
    c.lineTo(0.93, 0.1);
    c.lineTo(-0.93, 0.1);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = accent;
    c.fillRect(-0.83, -0.4, 1.66, 0.3);
    c.fillStyle = "#fff9";
    c.fillRect(-0.73, -0.39, 0.48, 0.055);
    c.restore();
  }
  tag(c, player?.name || "TAP VEST", x, bottom + 12, accent);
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
