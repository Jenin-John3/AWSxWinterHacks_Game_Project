// Camera preview uses object-fit:cover, centered, with an optional sight zoom.
export function project(poses, vw, vh, w, h, zoom = 1, mirror = false) {
  if (!vw || !vh || !w || !h) return [];
  const scale = Math.max(w / vw, h / vh) * zoom;
  const projected = [];
  for (const pose of poses) {
    const points = pose.map((p) => ({
      x: w / 2 + (p.x - 0.5) * vw * scale * (mirror ? -1 : 1),
      y: h / 2 + (p.y - 0.5) * vh * scale,
      visible: p.visibility >= 0.52,
    }));
    const l = points[11],
      r = points[12],
      a = points[23],
      b = points[24];
    if (!l?.visible || !r?.visible) continue;
    const span = Math.hypot(l.x - r.x, l.y - r.y);
    if (span < Math.min(w, h) * 0.042) continue;
    const cx = (l.x + r.x) / 2,
      top = (l.y + r.y) / 2;
    const hipY = a?.visible && b?.visible ? (a.y + b.y) / 2 : top + span * 1.38;
    const bottom = Math.max(
      top + span * 0.68,
      Math.min(top + span * 1.85, hipY),
    );
    const bx = a?.visible && b?.visible ? (a.x + b.x) / 2 : cx;
    if (cx + span < 0 || cx - span > w || top > h || bottom < 0) continue;
    projected.push({ cx, bx, top, bottom, radius: span * 0.57, points });
  }
  return projected;
}
export function onTarget(targets, x, y) {
  if (targets.length !== 1) return false;
  const { cx, bx, top, bottom, radius } = targets[0];
  const t = (y - top) / (bottom - top);
  if (t < -0.1 || t > 1.12) return false;
  return Math.abs(x - (cx + (bx - cx) * t)) <= radius * (1 - 0.19 * t);
}
