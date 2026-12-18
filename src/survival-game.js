// Local simulation in metres around a stationary player. No camera pixels
// or location data enter this module.
export function waves(random = Math.random) {
  const game = {
    hp: 100,
    kills: 0,
    wave: 0,
    time: 0,
    bots: [],
    ammo: 24,
    reload: 0,
    shot: -1000,
    hurt: -1000,
    hit: -1000,
    next: 0,
    left: 0,
  };
  function reload() {
    if (game.hp && !game.reload && game.ammo < 24)
      game.reload = game.time + 1350;
  }
  function shoot(target) {
    if (!game.hp || game.reload || game.time - game.shot < 180) return false;
    game.shot = game.time;
    if (!--game.ammo) reload();
    if (target && target.hp && game.bots.includes(target)) {
      target.hurt = game.hit = game.time;
      target.hp--;
      if (!target.hp) {
        target.down = game.time;
        game.kills++;
      }
    }
    return true;
  }
  function step(dt, yaw) {
    if (!game.hp) return;
    const t = (game.time += dt);
    if (game.reload && t >= game.reload) {
      game.reload = 0;
      game.ammo = 24;
    }
    for (let i = game.bots.length - 1; i >= 0; i--) {
      const b = game.bots[i];
      if (!b.hp) {
        if (t - b.down > 600) game.bots.splice(i, 1);
        continue;
      }
      const prev = b.range;
      b.range = Math.max(
        3.3,
        prev - dt * Math.min(0.00155, 0.00085 + game.wave * 0.00007),
      );
      const side = Math.sin((t - b.born) * 0.0014 + b.seed) * dt * 0.00042;
      b.bearing += side / b.range;
      b.travel = Math.hypot(prev - b.range, side);
      if (t >= b.fireAt) {
        b.shot = game.hurt = t;
        game.hp = Math.max(0, game.hp - 10);
        b.fireAt = t + Math.max(1750, 3200 - game.wave * 110) + random() * 800;
        if (!game.hp) return;
      }
    }
    if (!game.left && !game.bots.length) {
      game.wave++;
      game.left = game.wave + 1;
      game.next = t + (game.wave === 1 ? 700 : 2000);
      game.hp = Math.min(100, game.hp + 15);
    }
    if (game.left && t >= game.next && game.bots.length < 3) {
      const first = game.wave === 1 && game.left === 2;
      const bearing =
        yaw +
        (first ? 0 : (random() < 0.5 ? -1 : 1) * (0.23 + random() * 0.55));
      game.bots.push({
        bearing,
        range: first ? 7 : 7 + random() * 3,
        seed: random() * 6.28,
        born: t,
        travel: 0,
        hp: 3,
        fireAt: t + 3700 + random() * 900,
        hurt: -1000,
        shot: -1000,
      });
      game.left--;
      game.next = t + Math.max(1450, 3100 - game.wave * 200);
    }
  }
  return { game, step, shoot, reload };
}
