import * as T from "three";
import { prefs } from "../preferences.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { winter } from "./winter.js";
import { buildOutpost } from "./outpost.js";
import { clamp, distance, GUNS } from "./map.js";
export async function createScene(canvas) {
  const [glb, sky] = await Promise.all([
    new GLTFLoader().loadAsync("/operator.glb"),
    new T.TextureLoader().loadAsync("/sky.webp"),
  ]);
  const render = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(76, 1, 0.055, 164);
  scene.background = new T.Color(0x739ec5);
  scene.fog = new T.FogExp2(0xb7cddf, 0.019);
  const sun = new T.DirectionalLight(0xffe0b0, 2.25);
  sun.position.set(-18, 29, -15);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    near: 0.5,
    far: 89,
    left: -37,
    top: 37,
    right: 37,
    bottom: -37,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00036;
  sun.shadow.normalBias = 0.035;
  render.shadowMap.enabled = true;
  render.shadowMap.type = T.PCFShadowMap;
  render.shadowMap.autoUpdate = false;
  render.shadowMap.needsUpdate = true;
  scene.add(sun, new T.HemisphereLight(0xd6edff, 0xb9cce2, 1.71));
  const backdrop = buildOutpost(scene, sky);
  const effects = winter(scene);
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
  const actors = [];
  function actor() {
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
      shoot: -1000,
      hurt: -1000,
    };
  }
  const beams = Array.from({ length: 24 }, () => {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3),
    );
    const line = new T.Line(
      geo,
      new T.LineBasicMaterial({
        color: 0xffc376,
        transparent: true,
        depthWrite: false,
      }),
    );
    line.frustumCulled = false;
    line.visible = false;
    scene.add(line);
    return { line, at: -1e4 };
  });
  const sparks = Array.from({ length: 96 }, () => {
    const mesh = new T.Mesh(
      new T.OctahedronGeometry(0.022),
      new T.MeshBasicMaterial({ color: 0xffb44c }),
    );
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, at: -10000, vel: new T.Vector3(), origin: new T.Vector3() };
  });
  let beam = 0,
    spark = 0;
  function effect(e, ps, myId, t) {
    if (e.kind === "pulse") return;
    const p = ps[e.by];
    if (!p) return;
    if (actors[e.by]) actors[e.by].shoot = t;
    if (e.to >= 0 && actors[e.to]) actors[e.to].hurt = t;
    const b = beams[beam++ % beams.length],
      pos = b.line.geometry.attributes.position;
    b.at = t;
    const right = e.by === myId ? 0.16 : 0;
    pos.setXYZ(
      0,
      p.x + Math.sin(p.yaw) * 0.95 + Math.cos(p.yaw) * right,
      1.35 + Math.tan(p.tilt) * 0.95,
      p.z - Math.cos(p.yaw) * 0.95 + Math.sin(p.yaw) * right,
    );
    pos.setXYZ(1, e.x, e.y, e.z);
    pos.needsUpdate = true;
    for (let i = 0; i < 6; i++) {
      const s = sparks[spark++ % sparks.length];
      s.at = t;
      s.origin.set(e.x, e.y, e.z);
      s.vel.set(
        (Math.random() - 0.5) * 2,
        Math.random() * 2,
        (Math.random() - 0.5) * 2,
      );
      s.mesh.material.color.setHex(
        e.kind === "block" ? 0x55ffff : i % 2 ? 0xffad46 : 0xfff1d1,
      );
    }
  }
  let width,
    height,
    scale = 0,
    frames = 0,
    elapsed = 0,
    auto = 1.5;
  function draw({
    w,
    h,
    t,
    dt,
    ps,
    id,
    me,
    yaw,
    tilt,
    ads,
    kick,
    now,
    storm,
    motion,
  }) {
    // Adjust only after a sustained run of slow frames. Avoid alternating
    // resolution with every short shader compile or network stall.
    if (!prefs.low) {
      elapsed += dt;
      if (++frames >= 105) {
        const ms = elapsed / frames;
        if (ms > 35 && auto > 1) auto = Math.max(0.9, auto - 0.3);
        else if (ms < 19 && auto < 1.5) auto = Math.min(1.5, auto + 0.15);
        frames = 0;
        elapsed = 0;
      }
    }
    const targetScale = Math.min(
      devicePixelRatio,
      prefs.low ? 0.83 : auto,
      1100 / h,
      1650 / w,
      Math.sqrt(1450000 / (w * h)),
    );
    if (width !== w || height !== h || scale !== targetScale) {
      width = w;
      height = h;
      scale = targetScale;
      render.setPixelRatio(scale);
      render.setSize(w, h, false);
      camera.aspect = w / h;
    }
    const zoom = 1 + (GUNS[me.gun].zoom - 1) * ads;
    camera.fov =
      (2 * Math.atan(Math.tan((76 * Math.PI) / 360) / zoom) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    camera.position.set(
      me.x,
      1.52 + (prefs.quiet ? 0 : motion * 0.016 * Math.sin(t * 0.016)),
      me.z,
    );
    camera.rotation.set(
      tilt + (prefs.quiet ? 0 : kick * 0.011),
      -yaw,
      0,
      "YXZ",
    );
    camera.updateMatrixWorld();
    backdrop.position.x = me.x;
    backdrop.position.z = me.z;
    const heat = me.heat > now;
    scene.fog.density = 0.019 + storm * (heat ? 0.008 : 0.047);
    backdrop.material.userData.blow.value = storm * (heat ? 0.22 : 0.98);
    for (const a of actors) if (a) a.root.visible = false;
    for (const p of ps) {
      if (p.id === id) continue;
      const a = (actors[p.id] ??= actor()),
        j = a.joints;
      const dead = p.dead > now;
      const fall = dead ? clamp(1 - (p.dead - now) / 2800, 0, 1) : 0;
      if (fall > 0.6) continue;
      a.root.visible = true;
      const speed = a.last
        ? Math.min(1, (distance(p, a.last) * 1000) / (dt * 2.1 + 0.01))
        : 0;
      a.last = { x: p.x, z: p.z };
      a.phase += dt * 0.011 * speed;
      a.root.position.set(p.x, 0, p.z);
      a.root.rotation.set(0, -p.yaw, 0, "YXZ");
      a.body.rotation.x = fall ? Math.min(1, fall * 4.7) * 1.48 : 0;
      a.body.position.y = -Math.max(0, fall - 0.35) * 2;
      const glow = p.shield > now;
      a.mat.emissive.setHex(
        glow ? 0x107092 : t - a.hurt < 115 ? 0xec5421 : heat ? 0xc43604 : 0,
      );
      a.dot.material.color.setHex(glow ? 0x47e4ff : 0xff5b1a);
      a.dot.visible = !dead;
      a.dot.rotation.y = t * 0.002;
      a.flash.visible = !prefs.quiet && t - a.shoot < 91;
      j.chest.rotation.x =
        p.tilt * 0.7 - Math.max(0, 1 - (t - a.shoot) / 170) * 0.09;
      j.chest.position.y =
        0.92 +
        Math.sin(t * 0.0025 + p.id) * 0.008 +
        speed * Math.abs(Math.cos(a.phase)) * 0.031;
      for (const [n, side] of [
        [1, "L"],
        [-1, "R"],
      ]) {
        const s = Math.sin(a.phase) * n * speed;
        j["thigh" + side].rotation.x = 0.39 * s;
        j["calf" + side].rotation.x =
          -Math.max(0, Math.cos(a.phase) * n) * speed * 0.57;
      }
    }
    for (const b of beams) {
      b.line.visible = t - b.at < 100;
      b.line.material.opacity = 0.85 * (1 - (t - b.at) / 100);
    }
    for (const s of sparks) {
      const age = (t - s.at) * 0.001;
      s.mesh.visible = age < 0.34;
      if (s.mesh.visible) {
        s.mesh.position.copy(s.origin).addScaledVector(s.vel, age);
        s.mesh.position.y -= 4 * age * age;
        s.mesh.scale.setScalar(1.4 - age * 4);
      }
    }
    effects(ps, t, dt, storm);
    render.render(scene, camera);
  }
  function dispose() {
    const items = new Set();
    scene.traverse((o) => {
      if (o.geometry) items.add(o.geometry);
      if (o.material) {
        items.add(o.material);
        if (o.material.map) items.add(o.material.map);
      }
    });
    for (const m of items) m.dispose();
    sun.shadow.dispose();
    render.dispose();
  }
  return { draw, effect, dispose };
}
