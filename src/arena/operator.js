import * as T from "three";

export function operators(scene, glb) {
  const shade = document.createElement("canvas");
  shade.width = shade.height = 64;
  const c = shade.getContext("2d"),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#000d");
  g.addColorStop(0.5, "#0007");
  g.addColorStop(1, "#0000");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.25),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shade),
      color: 0x1d3242,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;

  return function actor() {
    const root = new T.Group(),
      body = glb.scene.clone(true);
    const mat = new T.MeshLambertMaterial({ vertexColors: true });
    const joints = {};
    body.traverse((m) => {
      if (m.isMesh) {
        m.material = mat;
        m.receiveShadow = true;
        joints[m.name] = m;
      }
    });
    for (const [parent, child] of [
      ["thighL", "calfL"],
      ["thighR", "calfR"],
      ["chest", "mask"],
    ])
      joints[parent].attach(joints[child]);
    const sh = shadow.clone();
    sh.position.y = 0.019;
    const flash = new T.Mesh(
      new T.OctahedronGeometry(0.087),
      new T.MeshBasicMaterial({ color: 0xffdc70 }),
    );
    flash.position.set(-0.045, 1.4, -0.94);
    const dot = new T.Mesh(
      new T.OctahedronGeometry(0.085),
      new T.MeshBasicMaterial({ color: 0xff561c }),
    );
    dot.position.y = 2.16;
    dot.scale.set(1, 0.82, 1);
    root.add(sh, body, flash, dot);
    scene.add(root);
    return {
      root,
      joints,
      mat,
      body,
      flash,
      dot,
      phase: 0,
      speed: 0,
      shoot: -1000,
      hurt: -1000,
    };
  };
}

// Distance drives each stride. Bend the trailing knee as the foot lifts,
// counter-rotate the torso and transfer weight onto the planted leg.
export function walk(a, travel, dt, running, tilt, time, seed) {
  const j = a.joints;
  const speed = travel / Math.max(0.001, dt);
  const target =
    travel > 1 ? 0 : Math.min(1, speed / (running ? 0.0038 : 0.001));
  a.speed += (target - a.speed) * -Math.expm1(-dt / 75);
  if (travel < 1) a.phase += (travel * Math.PI) / (running ? 1.23 : 0.65);
  const swing = Math.sin(a.phase) * a.speed;
  const lift = Math.cos(a.phase) * a.speed;
  const bend = running ? 0.84 : 0.52;
  const stride = running ? 0.54 : 0.34;
  const left = Math.max(0, lift) * bend,
    right = Math.max(0, -lift) * bend;
  j.thighL.rotation.x = stride * swing + left * 0.58;
  j.thighR.rotation.x = -stride * swing + right * 0.58;
  j.calfL.rotation.x = -left;
  j.calfR.rotation.x = -right;
  j.chest.rotation.x =
    tilt * 0.7 - Math.max(0, 1 - (time - a.shoot) / 170) * 0.09;
  j.chest.rotation.y = -swing * 0.115;
  j.mask.rotation.y = swing * 0.095;
  j.chest.rotation.z = lift * 0.045;
  j.chest.position.x = lift * 0.028;
  j.chest.position.y =
    0.92 + Math.sin(time * 0.0025 + seed) * 0.008 + Math.abs(lift) * 0.037;
}
