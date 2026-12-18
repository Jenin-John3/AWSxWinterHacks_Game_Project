import * as T from "three";
import { prefs } from "./preferences.js";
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
function rifleBody(m, gun) {
  const compact = gun === 1,
    precision = gun === 2;
  const steel = compact ? 0x336a70 : precision ? 0x727665 : 0x38414a;
  const oxide = compact ? 0x203039 : precision ? 0x353b36 : 0x252a30;
  const ember = compact ? 0x34eaca : precision ? 0xe7ba5c : 0xeb6225;
  return batch(m, (b, c, put) => {
    // Barrel, brake and segmented handguard.
    c(steel, 0, 0, -0.67, 0.018, 0.36);
    c(carbon, 0, 0, -0.835, 0.031, 0.095, 12);
    for (let i = 0; i < 4; i++)
      c(i === 0 ? edge : oxide, 0, 0, -0.87 + i * 0.019, 0.033, 0.008, 12);
    if (compact) {
      c(black, 0, 0, -0.783, 0.047, 0.232, 18);
      for (let i = 0; i < 6; i++)
        c(i === 0 ? ember : steel, 0, 0, -0.888 + 0.018 * i, 0.048, 0.006, 18);
    } else if (precision) {
      c(edge, 0, 0, -0.955, 0.023, 0.45);
      c(carbon, 0, 0, -1.19, 0.043, 0.18, 12);
      for (let i = 0; i < 4; i++)
        c(i === 3 ? ember : edge, 0, 0, -1.26 + i * 0.04, 0.045, 0.013, 12);
    }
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
    if (precision) {
      // Hollow rings, turrets and an amber focus index on a magnifying optic.
      const ring = (z, r, t, col) =>
        put(new T.TorusGeometry(r, t, 8, 36), col, 0, 0.207, z);
      for (const z of [
        -0.215, -0.195, -0.168, -0.12, -0.06, 0, 0.042, 0.069, 0.084,
      ])
        ring(z, 0.087, 0.012, z === 0.069 ? ember : oxide);
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16;
        b(
          carbon,
          Math.sin(a) * 0.087,
          0.207 + Math.cos(a) * 0.087,
          -0.059,
          0.018,
          0.014,
          0.29,
          0,
          0,
          0,
          -a,
        );
        b(
          i % 4 ? steel : edge,
          Math.sin(a) * 0.101,
          0.207 + Math.cos(a) * 0.101,
          0.056,
          0.009,
          0.009,
          0.043,
          0,
          0,
          0,
          -a,
        );
      }
      c(carbon, 0, 0.312, -0.09, 0.035, 0.057, 24, 0);
      c(steel, 0, 0.339, -0.09, 0.038, 0.014, 24, 0);
      c(ember, 0, 0.334, -0.09, 0.04, 0.003, 24, 0);
      c(oxide, 0.112, 0.207, -0.091, 0.036, 0.046, 16, 0, 0, Math.PI / 2);
      b(black, 0, 0.112, 0.107, 0.103, 0.029, 0.024, 0.004);
    } else if (compact) {
      // An open micro sight with a shallow protective rim.
      b(black, 0, 0.14, 0.021, 0.107, 0.032, 0.11, 0.005);
      for (const s of [-1, 1]) {
        b(steel, s * 0.063, 0.199, 0.017, 0.016, 0.116, 0.061, 0.004);
        b(black, s * 0.063, 0.199, 0.05, 0.017, 0.118, 0.01, 0.003);
        b(ember, s * 0.063, 0.208, 0.056, 0.016, 0.005, 0.004);
        b(
          oxide,
          s * 0.05,
          0.253,
          0.014,
          0.052,
          0.014,
          0.066,
          0.004,
          0,
          0,
          -s * 0.52,
        );
        b(ember, s * 0.05, 0.166, 0.056, 0.016, 0.005, 0.004);
      }
      b(steel, 0, 0.263, 0.019, 0.073, 0.012, 0.063, 0.004);
      b(ember, 0, 0.163, 0.055, 0.028, 0.003, 0.004);
      b(steel, 0, 0.045, 0.282, 0.14, 0.049, 0.142, 0.009);
      for (let i = 0; i < 4; i++)
        b(ember, 0, 0.071, 0.261 + i * 0.009, 0.11, 0.006, 0.004);
    } else {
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
    }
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
// The armoury and first-person models are built from the same meshes.
let inspection;
export function inspectWeapon(mount, gun) {
  if (!inspection) {
    const renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(29, 1, 0.01, 12);
    const hemi = new T.HemisphereLight(0xe1f5ff, 0x8299ae, 2.85);
    const left = new T.DirectionalLight(0xffcf92, 2.9);
    left.position.set(-3, 2, 3);
    const rim = new T.DirectionalLight(0x76ceff, 6);
    rim.position.set(1, 2, -3);
    const pivot = new T.Group();
    scene.add(pivot, hemi, left, rim, camera);
    inspection = { renderer, scene, camera, pivot, m: material(), models: [] };
  }
  const { renderer, scene, camera, pivot, m, models } = inspection;
  let model = models[gun];
  if (!model) {
    model = models[gun] = new T.Group();
    const accent = [0xeb6225, 0x35d9bb, 0xdca75c][gun];
    const profile = batch(m, (b, c) => {
      b(carbon, 0, -0.214, 0.13, 0.08, 0.252, 0.116, 0.015, -0.28);
      b(steel, 0, -0.34, 0.163, 0.083, 0.034, 0.124, 0.006, -0.28);
      b(oxide, 0, -0.17, -0.001, 0.052, 0.019, 0.14, 0.004);
      b(steel, 0, -0.133, 0.027, 0.02, 0.07, 0.019, 0.003, 0.52);
      b(carbon, 0, -0.09, 0.416, 0.114, 0.244, 0.073, 0.021, -0.16);
      b(steel, 0, -0.048, 0.315, 0.099, 0.104, 0.231, 0.019, 0.27);
      b(oxide, 0, -0.117, 0.358, 0.067, 0.048, 0.167, 0.014, 0.49);
      b(accent, 0, 0.058, 0.316, 0.131, 0.021, 0.034, 0.004);
      for (const side of [-1, 1]) {
        b(black, 0.065 * side, -0.082, -0.017, 0.016, 0.037, 0.121, 0.007);
        for (let i = 0; i < 3; i++)
          b(
            accent,
            0.074 * side,
            -0.083,
            -0.048 + i * 0.025,
            0.003,
            0.026,
            0.012,
            0.002,
            0.25,
          );
      }
    });
    const mag = magazine(m);
    mag.scale.set(
      gun === 1 ? 0.68 : 1,
      gun === 2 ? 0.66 : 1,
      gun === 1 ? 0.82 : 1,
    );
    model.add(rifleBody(m, gun), mag, profile);
    model.scale.z = [1, 0.79, 1.04][gun];
    const bounds = new T.Box3().setFromObject(model);
    model.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-1);
    pivot.add(model);
  }
  for (const child of pivot.children) child.visible = child === model;
  const canvas = renderer.domElement;
  mount.replaceChildren(canvas);
  canvas.setAttribute("aria-label", "Drag to rotate the 3D weapon");
  let yaw = 0.42,
    tilt = 0.13,
    pointer;
  function draw() {
    if (!mount.isConnected || mount.hidden) return;
    const w = mount.clientWidth,
      h = mount.clientHeight;
    if (!w || !h) return;
    if (
      Math.abs(canvas.width - w * renderer.getPixelRatio()) > 1 ||
      Math.abs(canvas.height - h * renderer.getPixelRatio()) > 1
    ) {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(w, h, false);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.position.z = Math.max(
      1.71,
      [1.59, 1.47, 2.15][gun] / (0.515 * camera.aspect),
    );
    pivot.rotation.set(tilt, Math.PI * 0.5 + yaw, -0.061, "ZXY");
    renderer.render(scene, camera);
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointer = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!pointer) return;
    yaw += (e.clientX - pointer[0]) * 0.012;
    tilt = Math.max(-1, Math.min(1, tilt + (e.clientY - pointer[1]) * 0.009));
    pointer = [e.clientX, e.clientY];
    draw();
  };
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      () => {
        pointer = null;
      };
  draw();
  const resize = new ResizeObserver(() => {
    if (canvas.parentNode === mount && mount.isConnected) draw();
    else resize.disconnect();
  });
  resize.observe(mount);
}
function magazine(m) {
  return batch(m, (b) => {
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
  const mag = magazine(m);
  const lens = new T.Mesh(
    new T.PlaneGeometry(0.098, 0.099),
    new T.MeshBasicMaterial({
      color: 0x48acc2,
      opacity: 0.14,
      transparent: true,
    }),
  );
  lens.position.set(0, 0.204, 0.024);
  let active = 0;
  const bodies = [rifleBody(m, 0)];
  group.add(bodies[0], hand, mag, lens);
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
  const shells = [shell, shell.clone(), shell.clone()];
  for (const s of shells) {
    s.userData.time = -1e5;
    scene.add(s);
  }
  const puffs = Array.from({ length: 5 }, () => {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: flash.material.map,
        color: 0xa4bbcc,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.15,
      }),
    );
    scene.add(puff);
    return puff;
  });
  let width,
    height,
    previousShot = -1e5,
    casing = 0;
  return function draw({
    w,
    h,
    t,
    ads,
    aimPoint,
    kick,
    shot,
    reload,
    down,
    gun = 0,
    motion = 0,
    densityCap = 1.35,
    gait = 0,
    turn = 0,
    rise = 0,
  }) {
    if (active !== gun) {
      bodies[active].visible = false;
      if (!bodies[gun]) {
        bodies[gun] = rifleBody(m, gun);
        group.add(bodies[gun]);
      }
      bodies[gun].visible = true;
      active = gun;
      lens.geometry.dispose();
      lens.geometry =
        gun === 2
          ? new T.CircleGeometry(0.077, 36)
          : new T.PlaneGeometry(gun === 1 ? 0.109 : 0.098, 0.099);
      lens.material.color.setHex([0x48acc2, 0x63f7c6, 0xffd472][gun]);
      lens.position.z = gun === 2 ? 0.083 : 0.024;
      group.scale.z = [1, 0.79, 1.04][gun];
      mag.scale.set(
        gun === 1 ? 0.68 : 1,
        gun === 2 ? 0.66 : 1,
        gun === 1 ? 0.82 : 1,
      );
      flash.position.z = gun === 2 ? -1.32 : -0.93;
      light.position.z = flash.position.z;
    }
    if (prefs.quiet) {
      kick *= 0.23;
      motion = turn = rise = 0;
    }
    const density = Math.min(
      prefs.low ? 0.9 : densityCap,
      devicePixelRatio,
      Math.sqrt(1350000 / (w * h)),
    );
    if (w !== width || h !== height || render.getPixelRatio() !== density) {
      width = w;
      height = h;
      render.setPixelRatio(density);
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
    const sway =
      (prefs.quiet ? 0 : Math.sin(t * 0.0023) * 0.003) +
      motion * Math.sin(gait) * 0.013;
    const lift = motion * Math.sin(gait * 2) * 0.006;
    group.position.set(
      hip * (0.185 * side + sway - turn * 0.012) + dip * 0.065,
      -0.207 +
        hip * (-0.096 - portrait * 0.116 + sway + lift - rise * 0.009) -
        dip * 0.119 -
        down * 0.45,
      -0.49 -
        (gun === 2 ? 0.085 : 0) -
        hip * (0.085 + portrait * 0.38) +
        kick * 0.045 -
        dip * 0.048,
    );
    group.rotation.set(
      hip * 0.112 + kick * 0.044 - dip * 0.12 - down * 0.52,
      hip * 0.165 * side + dip * 0.12,
      hip * (-0.055 + sway - turn * 0.038) + dip * 1.07 + kick * 0.022,
    );
    mag.position.y = -0.32 * Math.pow(dip, 3);
    hand.position.set(0.015 * dip, -0.22 * dip, 0.24 * dip);
    light.intensity =
      !prefs.quiet && shot < 66 ? [1.25, 0.73, 2.1][gun] * (1 - shot / 66) : 0;
    flash.visible = !prefs.quiet && shot < 58;
    flash.scale.setScalar((0.43 + Math.random() * 0.24) * [1, 0.68, 1.51][gun]);
    if (shot < 150 && Math.abs(t - shot - previousShot) > 2) {
      previousShot = t - shot;
      const brass = shells[casing++ % shells.length];
      brass.userData.time = t - shot;
      brass.userData.x = 0.064 + hip * 0.062;
      brass.userData.y = -0.21 - hip * 0.095;
      brass.scale.setScalar([1, 0.75, 1.2][gun]);
    }
    for (const s of shells) {
      const age = t - s.userData.time;
      s.visible = age < 310;
      if (!s.visible) continue;
      s.position.set(
        s.userData.x + age * 0.00079,
        s.userData.y + age * 0.0027 - age * age * 0.000009,
        -0.56 - hip * 0.175 + age * 0.00041,
      );
      s.rotation.set(age * 0.04, age * 0.025, age * 0.078);
    }
    for (let i = 0; i < puffs.length; i++) {
      const s = puffs[i],
        age = (shot - i * 22) / 400;
      s.visible = age > 0 && age < 1;
      if (s.visible) {
        s.position.set(
          0.055 * hip - age * 0.19 + 0.04 * Math.sin(age * 2 + i),
          -0.207 - hip * 0.049 + age * 0.34,
          -1.35 + age * 0.11,
        );
        s.scale.setScalar(0.052 + 0.31 * age);
        s.material.opacity = 0.15 * (1 - age);
      }
    }
    render.render(scene, camera);
  };
}
