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
    projected.push({
      cx,
      bx,
      top,
      bottom,
      radius: span * 0.57,
      points,
      raw: pose,
    });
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

// Keep bindings in camera coordinates. A zoom or a resize must not swap seats.
export class VestTracker {
  previous = [];
  others = [];
  update(poses, people, seat, now, time) {
    this.others = people.map((_, i) => i).filter((i) => i !== seat);
    const claims = new Map();
    const tracks = poses.map((p) => {
      const [a, b] = [p.raw[11], p.raw[12]];
      const x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2;
      const candidates = this.previous.filter(
        (t) => time - t.time < 700 && Math.hypot(x - t.x, y - t.y) < 0.12,
      );
      for (const t of candidates) claims.set(t, (claims.get(t) || 0) + 1);
      return {
        x,
        y,
        p,
        time,
        prev: candidates.length === 1 ? candidates[0] : null,
      };
    });
    for (const t of tracks) {
      if (this.others.length === 1 && tracks.length === 1)
        t.id = this.others[0];
      else if (this.others.length > 1 && t.prev && claims.get(t.prev) === 1)
        t.id = t.prev.id;
      delete t.prev;
      t.p.id = t.id;
      t.p.player = people[t.id];
      t.p.down = t.p.player?.immune > now;
    }
    this.previous = tracks;
  }
  assign(x, y) {
    if (this.others.length < 2) return;
    const matches = this.previous.filter((t) => onTarget([t.p], x, y));
    if (matches.length !== 1) return;
    const t = matches[0];
    const next =
      t.id == null
        ? this.others.find((id) => !this.previous.some((q) => q.id === id))
        : this.others[this.others.indexOf(t.id) + 1];
    // When correcting an assignment, swap names rather than losing a
    // previously assigned seat. A final tap can leave a vest unassigned.
    const other = next != null && this.previous.find((q) => q.id === next);
    if (other) other.id = t.id;
    t.id = next;
  }
}
