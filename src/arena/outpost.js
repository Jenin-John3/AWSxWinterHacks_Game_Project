import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { forest, patina } from "./winter.js";
import { COVER, RELAY } from "./map.js";

function canvasMap(width, height, draw) {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  draw(el.getContext("2d"), width, height);
  const map = new T.CanvasTexture(el);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function buildOutpost(scene, sky) {
  let seed = 24601;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const ice = 0xe2eef0,
    dark = 0x273849,
    orange = 0xd65020,
    steel = 0x586977;
  const up = new T.Vector3(0, 1, 0),
    parts = [];
  function put(g, color, x, y, z, turn) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count,
      vc = new Float32Array(n * 3),
      rgb = new T.Color(color);
    for (let i = 0; i < n; i += 3) {
      const shade = 1 - rand() * 0.041;
      for (let k = i; k < i + 3; k++) {
        vc[k * 3] = rgb.r * shade;
        vc[k * 3 + 1] = rgb.g * shade;
        vc[k * 3 + 2] = rgb.b * shade;
      }
    }
    g.setAttribute("color", new T.BufferAttribute(vc, 3));
    g.deleteAttribute("uv");
    if (turn instanceof T.Quaternion) g.applyQuaternion(turn);
    else if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    parts.push(g);
  }
  const box = (color, x, y, z, w, h, d, r) =>
    put(new T.BoxGeometry(w, h, d), color, x, y, z, r);
  function pole(color, a, b, r, n = 6) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b),
      d = B.clone().sub(A);
    put(
      new T.CylinderGeometry(r, r, d.length(), n),
      color,
      ...A.lerp(B, 0.5).toArray(),
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
    );
  }
  const logoCache = new Map();
  function stencil(text, x, y, z, width, rot = 0) {
    if (!logoCache.has(text))
      logoCache.set(
        text,
        new T.MeshBasicMaterial({
          transparent: true,
          map: canvasMap(512, 160, (c) => {
            c.textAlign = "center";
            c.fillStyle = "#fffaea";
            c.font = '900 132px "Barlow Condensed",sans-serif';
            c.fillText(text, 256, 125, 500);
            for (let i = 0; i < 3200; i++)
              c.clearRect(rand() * 512, rand() * 160, rand() * 3, rand() * 3);
          }),
        }),
      );
    const sign = new T.Mesh(
      new T.PlaneGeometry(width, width * 0.3125),
      logoCache.get(text),
    );
    sign.position.set(x, y, z);
    sign.rotation.y = rot;
    scene.add(sign);
  }
  for (const [x, z, w, d, h, k] of COVER) {
    const roof = (y = h, extra = 0.1) =>
      box(ice, x, y + 0.045, z, w + extra, 0.11, d + extra);
    if (["orange", "blue"].includes(k)) {
      const vertical = w < d,
        turn = vertical ? Math.PI / 2 : 0;
      const body = k === "orange" ? 0xc9471c : 0x23647a,
        trim = k === "orange" ? 0x8d331d : 0x184156;
      const W = Math.max(w, d),
        D = Math.min(w, d);
      const piece = (col, i, y, j, a, b, c) =>
        box(
          col,
          x + (vertical ? j : i),
          y,
          z + (vertical ? -i : j),
          a,
          b,
          c,
          turn,
        );
      piece(body, 0, h / 2, 0, W, h, D);
      for (const s of [-1, 1]) {
        for (let i = -W / 2 + 0.22; i < W / 2 - 0.12; i += 0.29)
          piece(body, i, h / 2, s * (D / 2 + 0.021), 0.13, h - 0.21, 0.067);
        for (const y of [0.1, h - 0.09])
          piece(trim, 0, y, (s * D) / 2, W, 0.16, 0.19);
        for (const t of [-1, 1]) {
          piece(trim, t * (W / 2 - 0.06), h / 2, (s * D) / 2, 0.17, h, 0.22);
          piece(
            dark,
            s * (W / 2 + 0.027),
            h / 2,
            t * 0.65,
            0.075,
            h - 0.13,
            0.046,
          );
          piece(steel, s * (W / 2 + 0.07), 1, t * 0.65, 0.09, 0.055, 0.54);
          piece(trim, s * (W / 2 + 0.01), h / 2, 0, 0.053, h, 0.06);
        }
        const off = s * (D / 2 + 0.065);
        stencil(
          k === "orange" ? "SPITI  /  17" : "NORTH",
          x + (vertical ? off : 0),
          1.65,
          z + (vertical ? 0 : off),
          3.5,
          turn + (s < 0 ? Math.PI : 0),
        );
      }
      roof();
      continue;
    }
    if (k === "cabin") {
      box(0x536776, x, h / 2, z, w, h, d);
      pole(steel, [x, h, z], [x, 6.45, z], 0.077);
      for (let n = 0; n < 2; n++)
        box(orange, x, 6.22 + n * 0.19, z, 0.2, 0.089, 0.2);
      box(dark, x, h - 0.17, z, w + 0.25, 0.31, d + 0.19);
      for (const side of [-1, 1]) {
        for (let k = -2; k < 3; k++) {
          const zz = z + k * 1.18;
          box(steel, x + side * (w / 2 + 0.13), 0.34, zz, 0.07, 0.45, 0.96);
          box(dark, x + side * (w / 2 + 0.16), 0.39, zz, 0.055, 0.12, 0.74);
        }
      }
      for (const s of [-1, 1]) {
        for (let a = -w / 2; a <= w / 2; a += 0.5)
          box(0x40515d, x + a, h / 2, z + (s * d) / 2, 0.055, h, 0.13);
        for (const a of [-1.85, 0, 1.85]) {
          box(dark, x + a, 2.71, z + s * (d / 2 + 0.095), 1.5, 1.27, 0.1);
          for (const q of [-1, 1])
            box(
              a === 0 ? 0xd39a62 : 0x94bdcb,
              x + a + q * 0.34,
              2.7,
              z + s * (d / 2 + 0.15),
              0.55,
              1,
              0.045,
            );
        }
        for (const a of [-1.85, 0, 1.85]) {
          box(ice, x + a, 2.04, z + s * (d / 2 + 0.124), 1.6, 0.115, 0.29);
          box(steel, x + a, 2.75, z + s * (d / 2 + 0.195), 1.42, 0.054, 0.057);
          box(dark, x + a, 3.42, z + s * (d / 2 + 0.107), 1.65, 0.094, 0.32);
        }
        for (let i = -3; i < 4; i++)
          box(steel, x + (s * w) / 2, h * 0.5, z + i, 0.12, h, 0.13);
        box(orange, x + s * (w / 2 + 0.07), 1.7, z, 0.08, 0.28, d);
        box(dark, x + s * (w / 2 + 0.1), 1.18, z, 0.08, 2.35, 1.37);
        box(steel, x + s * (w / 2 + 0.16), 1.12, z, 0.045, 2.2, 1.16);
        const face = x + s * (w / 2 + 0.205);
        box(dark, face, 1.45, z, 0.04, 0.68, 0.89);
        box(0xf2a553, face + s * 0.028, 1.45, z, 0.025, 0.56, 0.75);
        box(steel, face + s * 0.04, 1.45, z, 0.044, 0.6, 0.045);
        box(dark, face + s * 0.015, 0.93, z + 0.33, 0.07, 0.067, 0.32);
        for (let k = 0; k < 3; k++)
          box(dark, face + s * 0.01, 0.22 + k * 0.08, z, 0.034, 0.034, 0.78);
        box(orange, face, 2.47, z, 0.2, 0.11, 1.04);
        box(0xffdd8e, face + s * 0.065, 2.39, z, 0.15, 0.09, 0.9);
        stencil(
          x < 0 ? "A  /  17" : "B  /  17",
          x + s * (w / 2 + 0.17),
          3.06,
          z,
          3.6,
          (s * Math.PI) / 2,
        );
      }
      box(dark, x, h - 0.09, z, w + 0.4, 0.18, d + 0.4);
      roof(h, 0.51);
      box(steel, x + 1, h + 0.34, z - 1, 1.8, 0.7, 1.4);
      box(ice, x + 1, h + 0.72, z - 1, 1.9, 0.11, 1.5);
      continue;
    }
    if (k === "barrier" || k === "signal") {
      box(0x687786, x, h * 0.48, z, w, h * 0.96, d);
      box(dark, x, 0.18, z, w + 0.05, 0.34, d + 0.08);
      for (const s of [-1, 1]) {
        box(orange, x, h * 0.73, z + s * d * 0.5, w, 0.27, 0.04);
        for (let i = -w / 2 + 0.18; i < w / 2; i += 0.44)
          box(
            dark,
            x + i,
            h * 0.73,
            z + s * (d * 0.5 + 0.02),
            0.22,
            0.28,
            0.035,
          );
      }
      roof(h - 0.05);
      if (k === "signal") {
        box(0x23acb9, x, h + 0.025, z, w + 0.08, 0.14, d + 0.08);
        for (let i = -2; i < 3; i++)
          box(ice, x + i * 0.36, h + 0.104, z, 0.21, 0.022, d);
      }
      continue;
    }
    const col = k === "cargo" ? 0x677360 : 0x986747;
    box(col, x, h * 0.5, z, w, h, d);
    for (const y of [0.12, h - 0.11])
      box(dark, x, y, z, w + 0.12, 0.145, d + 0.12);
    for (const s of [-1, 1]) {
      box(dark, x + s * w * 0.35, h / 2, z, 0.105, h, d + 0.105);
      box(dark, x, h / 2, z + s * d * 0.35, w + 0.105, h, 0.105);
      for (const t of [-1, 1]) {
        const tx = x + t * w * 0.35,
          tz = z + s * d * 0.35;
        box(steel, tx, h * 0.59, z + s * (d / 2 + 0.066), 0.21, 0.24, 0.055);
        box(dark, tx, h * 0.59, z + s * (d / 2 + 0.096), 0.132, 0.155, 0.022);
        box(steel, x + t * (w / 2 + 0.066), h * 0.59, tz, 0.055, 0.24, 0.21);
        box(dark, x + t * (w / 2 + 0.096), h * 0.59, tz, 0.022, 0.155, 0.132);
        box(
          steel,
          x + t * (w / 2 - 0.065),
          h * 0.51,
          z + s * (d / 2 - 0.042),
          0.174,
          h - 0.19,
          0.154,
        );
      }
      for (let k = 0; k < 4; k++) {
        box(
          0x3a3229,
          x - 0.158 + k * 0.086,
          h * 0.64,
          z + s * (d / 2 + 0.049),
          k === 0 ? 0.072 : 0.038,
          0.122,
          0.016,
        );
        box(
          0x3a3229,
          x + s * (w / 2 + 0.049),
          h * 0.64,
          z - 0.158 + k * 0.086,
          0.016,
          0.122,
          k === 0 ? 0.072 : 0.038,
        );
      }
      box(0xe2aa4b, x, h * 0.63, z + s * (d / 2 + 0.015), 0.48, 0.28, 0.05);
      box(0xe2aa4b, x + s * (w / 2 + 0.015), h * 0.63, z, 0.05, 0.28, 0.48);
      for (let i = 0; i < 4; i++)
        box(
          0x414941,
          x,
          0.28 + i * h * 0.163,
          z + s * d * 0.502,
          w - 0.09,
          0.022,
          0.045,
        );
    }
    roof();
  }
  const zone = new T.Mesh(
    new T.RingGeometry(RELAY.radius - 0.11, RELAY.radius, 96),
    new T.MeshBasicMaterial({
      color: 0xf27624,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  );
  zone.position.set(RELAY.x, 0.022, RELAY.z);
  zone.rotation.x = -Math.PI / 2;
  scene.add(zone);
  for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12;
    box(
      orange,
      RELAY.x + Math.sin(a) * (RELAY.radius - 0.36),
      0.016,
      RELAY.z + Math.cos(a) * (RELAY.radius - 0.36),
      0.1,
      0.02,
      0.24,
      a,
    );
  }
  // Pylons, festive pennants and snow-laden treeline outside the collision wall.
  for (const sign of [-1, 1]) {
    for (const swap of [false, true]) {
      const border = (col, i, y, j, w, h, d) =>
        box(
          col,
          swap ? j : i,
          y,
          swap ? i : j,
          w,
          h,
          d,
          swap ? Math.PI / 2 : 0,
        );
      border(0x667c8d, 0, 0.77, sign * 24.18, 48, 1.54, 0.35);
      border(ice, 0, 1.57, sign * 24.18, 48, 0.12, 0.44);
      for (let i = -24; i <= 24; i += 3) {
        border(dark, i, 1.32, sign * 24.12, 0.12, 2.65, 0.15);
        border(orange, i, 2.41, sign * 24.12, 0.144, 0.23, 0.175);
      }
      for (const y of [1.8, 2.18, 2.59])
        border(steel, 0, y, sign * 24.16, 48, 0.024, 0.024);
    }
  }
  forest(scene, rand);
  for (const [x, z] of [
    [3, -26],
    [-25, 7],
    [26, 12],
  ]) {
    for (const s of [-1, 1]) {
      for (const a of [-1, 1])
        pole(
          steel,
          [x + s * 1.6, 0, z + a * 1.6],
          [x + s * 0.43, 14, z + a * 0.43],
          0.077,
        );
      for (let i = 0; i < 7; i++) {
        const y = i * 2,
          w = 1.6 - y * 0.084,
          k = i % 2 ? 1 : -1;
        pole(
          steel,
          [x + s * w, y, z + w * k],
          [x + s * (w - 0.17), y + 2, z - (w - 0.17) * k],
          0.049,
        );
        pole(
          steel,
          [x + w * k, y, z + s * w],
          [x - (w - 0.17) * k, y + 2, z + s * (w - 0.17)],
          0.049,
        );
      }
    }
    box(orange, x, 13.4, z, 2, 0.63, 2);
    pole(dark, [x, 14, z], [x, 18, z], 0.11);
    box(orange, x, 17.95, z, 0.33, 0.4, 0.33);
    for (const h of [14.6, 15.8, 17]) box(steel, x, h, z, 2.1, 0.085, 0.085);
  }
  const ground = canvasMap(1536, 1536, (c, w, h) => {
    c.fillStyle = "#dce6eb";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 15500; i++) {
      c.fillStyle = rand() > 0.46 ? "#7088a511" : "#ffffff36";
      c.beginPath();
      c.ellipse(
        rand() * w,
        rand() * h,
        rand() * 24,
        rand() * 3,
        -0.28,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(24, 24);
    c.fillStyle = "#526a8730";
    for (const dir of [0, Math.PI / 2]) {
      c.rotate(dir);
      for (let j = -24; j < 24; j += 0.29)
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            const x = a * 10 + b * 0.91 + Math.sin(j * 0.17) * 1.38;
            c.fillRect(x, j, 0.32, 0.18);
          }
    }
    c.restore();
    c.translate(w / 2, h / 2);
    c.fillStyle = "#1a2f4b66";
    c.shadowColor = "#163351aa";
    c.shadowBlur = 32;
    for (const [x, z, a, b] of COVER)
      c.fillRect((x - a / 2) * 24, (z - b / 2) * 24, a * 24, b * 24);
    c.shadowBlur = 0;
    const px = c.getImageData(-0, -0, w, h);
    for (let i = 0; i < px.data.length; i += 4) {
      let n = rand() * 25 - 12;
      for (let k = 0; k < 3; k++) px.data[i + k] += n;
    }
    c.putImageData(px, 0, 0);
  });
  const floor = new T.Mesh(
    new T.PlaneGeometry(64, 64),
    new T.MeshLambertMaterial({ map: ground }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const geometry = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const mesh = new T.Mesh(geometry, patina(geometry, rand));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  sky.wrapS = T.MirroredRepeatWrapping;
  sky.repeat.x = 2;
  sky.colorSpace = T.SRGBColorSpace;
  // The lower panorama sits at eye level, fading into clear sky above it.
  const dome = new T.SphereGeometry(117, 96, 62);
  const uv = dome.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const a = (uv.getY(i) - 0.5) * Math.PI;
    uv.setXY(
      i,
      0.75 - uv.getX(i),
      Math.max(0, Math.min(1, (Math.tan(a) * 98 + 32.52) / 102)),
    );
  }
  const skyMat = new T.MeshBasicMaterial({
    side: T.BackSide,
    map: sky,
    fog: false,
  });
  const blow = (skyMat.userData.blow = { value: 0 });
  skyMat.onBeforeCompile = (s) => {
    s.uniforms.blow = blow;
    s.vertexShader =
      "varying float elevation;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nelevation=position.y/117.;",
      );
    s.fragmentShader =
      "uniform float blow; varying float elevation;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.051,.103)*diffuse,smoothstep(.47,.68,elevation)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.474,.61,.737),blow*(1.-.35*smoothstep(.05,1.,elevation)));",
      );
  };
  const shell = new T.Mesh(dome, skyMat);
  shell.position.y = 1.52;
  scene.add(shell);
  return shell;
}
