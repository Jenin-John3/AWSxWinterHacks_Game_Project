import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const steel = 0x38414a,
  carbon = 0x171c22,
  edge = 0x596068,
  black = 0x0e1114,
  oxide = 0x252a30,
  snow = 0xa9b4b9,
  ember = 0xeb6225,
  glove = 0x313236,
  brass = 0xdf9d44;
const TAU = Math.PI * 2;
function batch(material, make) {
  const parts = [];
  function put(g, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    const color = new T.Color(c),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    parts.push(g);
  }
  function box(c, x, y, z, w, h, d, r = 0, ...rot) {
    put(
      r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
      ...rot,
    );
  }
  function barrel(c, x, y, z, r, l, n = 16, rx = Math.PI / 2, ry = 0, rz = 0) {
    put(new T.CylinderGeometry(r, r, l, n), c, x, y, z, rx, ry, rz);
  }
  make(box, barrel, put);
  const mesh = new T.Mesh(mergeGeometries(parts), material);
  parts.forEach((g) => g.dispose());
  return mesh;
}
function material() {
  const m = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x555b62,
    shininess: 30,
  });
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 localPt;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalPt=position;",
      );
    s.fragmentShader =
      "varying vec3 localPt;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 vec3 q=fract(localPt*vec3(124.3,371.7,428.6));
 q+=dot(q,q.yzx+33.33);
 float grain=fract((q.x+q.y)*q.z);
 diffuseColor.rgb*=0.80+grain*.38;
 diffuseColor.rgb+=vec3(.06)*step(.984,grain);
 `,
      );
  };
  return m;
}
function rifleBody(m) {
  return batch(m, (b, c, put) => {
    // Barrel, brake and segmented handguard.
    c(steel, 0, 0, -0.67, 0.018, 0.36);
    c(carbon, 0, 0, -0.835, 0.031, 0.095, 12);
    for (let i = 0; i < 4; i++)
      c(i === 0 ? edge : oxide, 0, 0, -0.87 + i * 0.019, 0.033, 0.008, 12);
    b(steel, 0, 0, -0.415, 0.089, 0.108, 0.41, 0.025);
    for (const s of [-1, 1]) {
      b(carbon, s * 0.043, 0.002, -0.426, 0.009, 0.058, 0.347, 0.004);
      for (let i = 0; i < 9; i++) {
        b(
          black,
          s * 0.048,
          0.008,
          -0.58 + i * 0.039,
          0.005,
          0.022,
          0.028,
          0.002,
        );
        b(edge, s * 0.049, -0.012, -0.58 + i * 0.039, 0.004, 0.004, 0.025);
      }
    }
    // Upper and lower receiver, buffer tube and stock.
    b(oxide, 0, -0.024, -0.002, 0.116, 0.174, 0.462, 0.024);
    c(steel, 0, 0.018, 0.01, 0.063, 0.46, 8);
    b(carbon, 0, -0.082, 0.054, 0.125, 0.094, 0.29, 0.014);
    b(steel, 0, -0.075, -0.152, 0.114, 0.107, 0.157, 0.01);
    c(black, 0, 0.009, 0.31, 0.043, 0.24);
    b(carbon, 0, 0.025, 0.346, 0.129, 0.136, 0.2, 0.024);
    b(oxide, 0, 0.067, 0.1, 0.144, 0.025, 0.25, 0.006);
    b(edge, 0, 0.067, 0.223, 0.19, 0.029, 0.033, 0.008);
    b(black, 0, 0.068, 0.234, 0.157, 0.018, 0.018, 0.002);
    // Discrete rail teeth catch the light along the top.
    b(black, 0, 0.072, -0.231, 0.076, 0.019, 0.81, 0.004);
    for (let i = 0; i < 38; i++)
      b(
        i % 7 === 0 ? steel : oxide,
        0,
        0.09,
        0.17 - i * 0.0215,
        0.09,
        0.019,
        0.014,
        0.002,
      );
    for (const s of [-1, 1]) {
      b(black, s * 0.06, 0.009, -0.014, 0.012, 0.049, 0.178, 0.004);
      b(edge, s * 0.066, 0.012, -0.019, 0.006, 0.025, 0.149, 0.002);
      b(oxide, s * 0.067, 0.014, -0.03, 0.006, 0.018, 0.105);
      for (const z of [-0.185, 0.106, 0.182]) {
        c(black, s * 0.061, -0.041, z, 0.011, 0.013, 12, 0, 0, Math.PI / 2);
        c(edge, s * 0.068, -0.041, z, 0.006, 0.003, 6, 0, 0, Math.PI / 2);
      }
      b(ember, s * 0.064, -0.024, 0.132, 0.007, 0.009, 0.034);
      for (let i = 0; i < 9; i++)
        b(steel, s * 0.074, 0.085, 0.206 - i * 0.008, 0.011, 0.013, 0.004);
    }
    // Front sight ears and adjustment post.
    b(carbon, 0, 0.108, -0.593, 0.069, 0.025, 0.047, 0.003);
    for (const s of [-1, 1])
      b(steel, s * 0.026, 0.13, -0.596, 0.01, 0.047, 0.022, 0.003);
    b(black, 0, 0.133, -0.595, 0.005, 0.043, 0.012);
    // Reflex optic, open center, protective hood, knobs and bolted mount.
    b(carbon, 0, 0.115, 0, 0.133, 0.045, 0.182, 0.009);
    b(steel, 0, 0.138, 0, 0.138, 0.024, 0.142, 0.006);
    b(black, 0, 0.149, 0.016, 0.119, 0.019, 0.137, 0.006);
    for (const s of [-1, 1]) {
      b(oxide, s * 0.061, 0.199, 0.012, 0.019, 0.106, 0.098, 0.006);
      b(steel, s * 0.061, 0.199, 0.057, 0.021, 0.103, 0.012, 0.004);
      b(black, s * 0.05, 0.202, 0.01, 0.006, 0.082, 0.092, 0.002);
      b(
        oxide,
        s * 0.051,
        0.25,
        0.012,
        0.02,
        0.042,
        0.095,
        0.005,
        0,
        0,
        s * 0.72,
      );
      c(carbon, s * 0.078, 0.177, 0.011, 0.023, 0.024, 20, 0, 0, Math.PI / 2);
      c(edge, s * 0.092, 0.177, 0.011, 0.016, 0.006, 16, 0, 0, Math.PI / 2);
      c(black, s * 0.096, 0.177, 0.011, 0.01, 0.005, 6, 0, 0, Math.PI / 2);
      c(black, s * 0.049, 0.116, 0.094, 0.011, 0.006, 12);
      c(edge, s * 0.049, 0.116, 0.098, 0.006, 0.003, 6);
      b(ember, s * 0.064, 0.2, 0.065, 0.013, 0.004, 0.003);
    }
    b(oxide, 0, 0.262, 0.012, 0.093, 0.018, 0.098, 0.007);
    b(steel, 0, 0.263, 0.058, 0.092, 0.015, 0.012, 0.004);
    b(black, 0, 0.253, 0.022, 0.083, 0.006, 0.077, 0.002);
    b(carbon, 0, 0.118, 0.098, 0.061, 0.033, 0.015, 0.004);
    for (let i = -1; i <= 1; i++)
      b(i === 0 ? ember : edge, i * 0.014, 0.119, 0.106, 0.008, 0.009, 0.002);
    // White winter tape around the handguard.
    for (let i = 0; i < 3; i++)
      b(
        i === 1 ? 0x77848c : snow,
        0,
        -0.005,
        -0.51 + i * 0.017,
        0.11,
        0.14,
        0.018,
        0.02,
      );
    b(ember, 0, -0.005, -0.529, 0.108, 0.136, 0.008, 0.02);
  });
}
function support(m) {
  return batch(m, (b, c) => {
    // Sleeve built along the forearm, separate cuff, curled support fingers and thumb.
    b(
      0x778689,
      -0.23,
      -0.219,
      -0.232,
      0.176,
      0.21,
      0.51,
      0.075,
      0.58,
      -0.67,
      -0.1,
    );
    for (let i = 0; i < 4; i++)
      b(
        i === 3 ? glove : 0x62717a,
        -0.161 + i * 0.016,
        -0.158 + i * 0.012,
        -0.303 - i * 0.013,
        0.18,
        0.179,
        0.041,
        0.018,
        0.58,
        -0.67,
        -0.1,
      );
    b(
      glove,
      -0.087,
      -0.067,
      -0.375,
      0.15,
      0.16,
      0.176,
      0.052,
      0.44,
      -0.5,
      0.16,
    );
    b(
      carbon,
      -0.124,
      -0.072,
      -0.366,
      0.092,
      0.119,
      0.137,
      0.032,
      0.44,
      -0.45,
      0.15,
    );
    for (let i = 0; i < 4; i++) {
      b(
        glove,
        -0.013,
        -0.075,
        -0.438 + i * 0.041,
        0.165,
        0.066,
        0.039,
        0.018,
        0.05,
        -0.08,
        -0.11,
      );
      b(oxide, 0.055, -0.046, -0.438 + i * 0.041, 0.036, 0.08, 0.037, 0.016);
      b(
        0x4b5053,
        -0.124,
        -0.04,
        -0.442 + i * 0.033,
        0.052,
        0.053,
        0.03,
        0.012,
        0,
        0,
        -0.1,
      );
    }
    b(
      glove,
      -0.064,
      0.016,
      -0.359,
      0.066,
      0.082,
      0.166,
      0.03,
      0.42,
      0.08,
      0.15,
    );
    b(
      oxide,
      -0.059,
      0.043,
      -0.333,
      0.068,
      0.05,
      0.079,
      0.019,
      0.39,
      0.04,
      0.15,
    );
  });
}
export function createWeapon(canvas) {
  const render = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  render.setClearColor(0, 0);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(53, 1, 0.025, 6);
  const m = material(),
    group = new T.Group(),
    hand = support(m);
  const mag = batch(m, (b) => {
    b(oxide, 0, -0.205, -0.147, 0.087, 0.232, 0.124, 0.009, 0.16);
    for (let i = 0; i < 6; i++)
      b(
        steel,
        0,
        -0.15 - i * 0.027,
        -0.14 - i * 0.004,
        0.091,
        0.008,
        0.126,
        0.002,
        0.16,
      );
  });
  const lens = new T.Mesh(
    new T.PlaneGeometry(0.098, 0.099),
    new T.MeshBasicMaterial({
      color: 0x48acc2,
      opacity: 0.14,
      transparent: true,
    }),
  );
  lens.position.set(0, 0.204, 0.024);
  group.add(rifleBody(m), hand, mag, lens);
  scene.add(group, new T.HemisphereLight(0xe3f2ff, 0x657482, 1.65));
  const sun = new T.DirectionalLight(0xffedd2, 2.1);
  sun.position.set(-2, 4, 1);
  scene.add(sun);
  const rim = new T.DirectionalLight(0x9ecfff, 3.1);
  rim.position.set(2, 1, -2);
  scene.add(rim);
  const light = new T.PointLight(0xff8833, 0, 1.65);
  light.position.set(0, 0.14, -0.87);
  group.add(light);
  const gleam = document.createElement("canvas");
  gleam.width = gleam.height = 128;
  const ctx = gleam.getContext("2d"),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.17, "#fff9ae");
  g.addColorStop(0.4, "#ff831cbb");
  g.addColorStop(1, "#fa501000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const flash = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(gleam),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  flash.position.set(0, 0.02, -0.93);
  group.add(flash);
  const shell = batch(m, (_, c) => {
    c(brass, 0, 0, 0, 0.009, 0.056, 9);
    c(oxide, 0, 0, 0.026, 0.01, 0.004, 9);
  });
  scene.add(shell);
  let width, height;
  return function draw({ w, h, t, ads, aimPoint, kick, shot, reload, down }) {
    if (w !== width || h !== height) {
      width = w;
      height = h;
      render.setPixelRatio(Math.min(1.35, devicePixelRatio));
      render.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    // Move the projection with the training reticle. Camera duels always use
    // the center of the viewport, including after a visit to the range.
    if (aimPoint) {
      const factor = 0.48 + ads * 0.52;
      camera.setViewOffset(
        w,
        h,
        (0.5 - aimPoint.x) * w * factor,
        (0.5 - aimPoint.y) * h * factor,
        w,
        h,
      );
    } else if (camera.view?.enabled) camera.clearViewOffset();
    const hip = 1 - ads,
      dip = Math.sin(Math.PI * reload);
    const side = Math.min(1, (w / h) * 0.94),
      portrait = 1 - Math.min(1, w / h);
    const sway = Math.sin(t * 0.0023) * 0.003;
    group.position.set(
      hip * (0.185 * side + sway) + dip * 0.065,
      -0.207 +
        hip * (-0.096 - portrait * 0.116 + sway) -
        dip * 0.119 -
        down * 0.45,
      -0.49 - hip * (0.085 + portrait * 0.38) + kick * 0.045 - dip * 0.048,
    );
    group.rotation.set(
      hip * 0.112 + kick * 0.044 - dip * 0.12 - down * 0.52,
      hip * 0.165 * side + dip * 0.12,
      -0.055 * hip + dip * 1.07 + kick * 0.022,
    );
    mag.position.y = -0.32 * Math.pow(dip, 3);
    hand.position.set(0.015 * dip, -0.22 * dip, 0.24 * dip);
    light.intensity = shot < 58 ? 1.25 * (1 - shot / 58) : 0;
    flash.visible = shot < 49;
    flash.scale.setScalar(0.43 + Math.random() * 0.24);
    shell.visible = shot < 260;
    if (shell.visible) {
      shell.position.set(
        0.17 + shot * 0.0029,
        -0.21 + shot * 0.0035 - shot * shot * 0.000012,
        -0.53 + shot * 0.00075,
      );
      shell.rotation.set(shot * 0.04, shot * 0.025, shot * 0.078);
    }
    render.render(scene, camera);
  };
}
