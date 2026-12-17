import { rules as R, loaded, phase } from "../src/rules.js";
export function referee(cedar, staticPolicies) {
  const policies = { staticPolicies };
  const engine = "Cedar " + cedar.getCedarVersion();
  const fresh = () => ({
    ammo: R.clip,
    reloadAt: 0,
    next: 0,
    shieldEnd: 0,
    chargedAt: 0,
    immune: 0,
    hp: 100,
    thermalEnd: 0,
    hits: 0,
    shots: 0,
    score: 0,
    blocks: 0,
    ready: false,
    again: false,
  });
  function room(code, mode) {
    return {
      code,
      mode,
      round: 1,
      players: [fresh()],
      start: 0,
      end: 0,
      audit: { allow: 0, deny: 0, recent: [] },
    };
  }
  function authorize(r, seat, action, now, context = {}) {
    const p = r.players[seat],
      stage = phase(r, now);
    const principal = { type: "Player", id: String(seat) },
      resource = { type: "Match", id: r.code };
    const result = cedar.isAuthorized({
      principal,
      action: { type: "Action", id: action },
      resource,
      context,
      policies,
      entities: [
        {
          uid: principal,
          parents: [],
          attrs: p
            ? {
                member: true,
                active: p.immune <= now,
                loaded: loaded(p, now) > 0 && p.reloadAt <= now,
                cycled: p.next <= now,
                partial: loaded(p, now) < (p.capacity ?? R.clip),
                loading: p.reloadAt > now,
                charged: p.chargedAt <= now,
              }
            : { member: false },
        },
        {
          uid: resource,
          parents: [],
          attrs: {
            duel: r.mode === "duel",
            seats: r.players.length,
            lobby: stage === "lobby",
            live: stage === "live",
            finished: stage === "end",
          },
        },
      ],
    });
    if (
      result.type !== "success" ||
      result.response.diagnostics.errors.length
    ) {
      throw Error("Invalid Cedar decision: " + JSON.stringify(result));
    }
    const decision = result.response.decision;
    r.audit[decision]++;
    // Keep one joined pair of decisions for the post-match explanation.
    // Only a real, on-target shot into a protected opponent can set it.
    const previous = r.audit.recent[0];
    if (
      action === "tag" &&
      context.protected &&
      context.onTarget &&
      decision === "deny" &&
      previous?.action === "fire" &&
      previous.seat === seat &&
      previous.at === now &&
      previous.decision === "allow"
    ) {
      const shield = r.players[1 - seat]?.shieldEnd > now;
      if (!r.audit.block || shield)
        r.audit.block = {
          seat,
          at: now,
          shield,
          shot: previous.reason[0],
          guard: result.response.diagnostics.reason[0],
        };
    }
    r.audit.recent.unshift({
      action,
      seat,
      decision,
      at: now,
      reason: result.response.diagnostics.reason,
    });
    r.audit.recent.length = Math.min(r.audit.recent.length, 8);
    return decision === "allow";
  }

  function start(r, now) {
    r.start = now + R.countdown;
    r.end = r.start + R[r.mode];
  }

  function act(r, seat, action, now, onTarget = false) {
    // Never forward a client action directly to the scoring policy.
    if (
      !["join", "ready", "fire", "reload", "pulse", "rematch"].includes(
        action,
      ) ||
      !authorize(r, seat, action, now)
    )
      return null;
    const p = r.players[seat],
      other = r.players[1 - seat];
    const event = { seat, action };
    if (action === "join") r.players.push(fresh());
    if (action === "ready") {
      p.ready = true;
      if (
        (r.mode !== "duel" || r.players.length === 2) &&
        r.players.every((x) => x.ready)
      )
        start(r, now);
    }
    if (action === "rematch") {
      p.again = true;
      if (r.players.every((x) => x.again)) {
        r.players = r.players.map(() => ({ ...fresh(), ready: true }));
        r.round++;
        r.audit = { allow: 0, deny: 0, recent: [] };
        start(r, now);
      }
    }
    if (action === "pulse") {
      p.thermalEnd = now + R.thermal;
      p.shieldEnd = now + R.shield;
      p.chargedAt = now + R.charge;
    }
    if (action === "reload") p.reloadAt = now + R.reload;
    if (action === "fire") {
      p.shots++;
      p.ammo = loaded(p, now) - 1;
      p.next = now + R.cycle;
      p.reloadAt = p.ammo === 0 ? now + R.reload : 0;
      const shielded = !!other && other.shieldEnd > now;
      const grace = !!other && other.immune > now;
      if (
        authorize(r, seat, "tag", now, {
          shot: true,
          onTarget: onTarget === true,
          protected: shielded || grace,
        })
      ) {
        p.hits++;
        event.hit = "tag";
        if (!other) p.score++;
        else {
          event.damage = Math.min(R.damage, other.hp);
          other.hp -= event.damage;
          if (other.hp === 0) {
            p.score++;
            event.hit = "down";
            Object.assign(other, {
              immune: now + R.respawn,
              hp: 100,
              ammo: R.clip,
              reloadAt: 0,
              shieldEnd: 0,
              thermalEnd: 0,
              chargedAt: 0,
            });
          }
        }
        if (other && p.score >= R.goal) r.end = now;
      } else if (onTarget && shielded) {
        other.blocks++;
        event.hit = "block";
      } else event.hit = onTarget ? "grace" : "miss";
    }
    return event;
  }

  return { engine, room, authorize, act };
}
