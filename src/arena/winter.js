import * as T from "three";
import { RELAY, distance } from "./map.js";

// One mesh per treeline. Tiers of folded boughs have a snowy top and a
// shaded underside, keeping an irregular silhouette against the ridgeline.
export function forest(scene, rand) {
  const positions = [],
    colors = [];
  const face = (a, b, c, col, gain = 1) => {
    const color = new T.Color(col).multiplyScalar(gain);
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  };
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 39; i++) {
      const offset = rand() * 77 - 38.5,
        edge = (26.8 + rand() * 13) * (side < 2 ? -1 : 1);
      const x = side % 2 ? offset : edge,
        z = side % 2 ? edge : offset,
        h = 2.6 + rand() ** 1.55 * 9.2;
      const dark = rand() < 0.5 ? 0x193b39 : 0x173438,
        green = 0x215049;
      for (let t = 0; t < 5; t++) {
        const a = t * Math.PI * 0.4,
          b = a + Math.PI * 0.4;
        face(
          [x + Math.cos(a) * 0.16, 0, z + Math.sin(a) * 0.16],
          [x, h * 0.8, z],
          [x + Math.cos(b) * 0.16, 0, z + Math.sin(b) * 0.16],
          0x594336,
        );
      }
      for (let n = 0; n < 7; n++) {
        const w = h * (0.24 - n * 0.03),
          k = n === 6 ? 5 : 7;
        const base = h * (0.115 + n * 0.115),
          start = rand() * Math.PI * 2;
        for (let j = 0; j < k; j++) {
          const a = start + (j * 2 * Math.PI) / k;
          const point = (r, y, da = 0) => [
            x + r * w * Math.cos(a + da),
            base + y * h,
            z + r * w * Math.sin(a + da),
          ];
          const size = 0.68 + rand() * 0.45,
            dy = (rand() - 0.5) * 0.07;
          const apex = point(0, n === 6 ? 0.236 : 0.208);
          const tip = point(size, dy),
            l = point(0.62 * size, dy + 0.037, -0.48),
            r = point(0.59 * size, dy + 0.041, 0.49);
          face(apex, l, tip, green);
          face(apex, tip, r, dark);
          face(l, tip, r, 0x183125);
          const layer = point(0, n === 6 ? 0.26 : 0.236),
            t = point(size * 0.96, dy + 0.022);
          const color = rand() > 0.6 ? 0xeff4f1 : 0xd6e9ee;
          face(
            layer,
            point(size * 0.56, dy + 0.055, -0.42),
            t,
            color,
            0.85 + rand() * 0.14,
          );
          face(
            layer,
            t,
            point(size * 0.54, dy + 0.057, 0.42),
            color,
            0.76 + rand() * 0.18,
          );
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const trees = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  trees.castShadow = trees.receiveShadow = true;
  scene.add(trees);
}

// Worn paint, melt lines and a little snow at the base of the metalwork.
export function patina(geometry, rand) {
  const size = 384;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d"),
    p = c.createImageData(size, size);
  for (let i = 0; i < p.data.length; i += 4) {
    const v = 190 + rand() * 63;
    p.data[i] = p.data[i + 1] = p.data[i + 2] = v;
    p.data[i + 3] = 255;
  }
  c.putImageData(p, 0, 0);
  for (let i = 0; i < 1300; i++) {
    c.fillStyle = rand() < 0.5 ? "#26140929" : "#ffffff29";
    c.fillRect(
      size * rand(),
      size * rand(),
      1 + rand() * 3,
      1 + rand() ** 3 * 83,
    );
  }
  for (let i = 0; i < 68; i++) {
    c.strokeStyle = "#131b2436";
    c.lineWidth = rand() * 0.93;
    const x = rand() * size,
      y = rand() * size;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + rand() * 32 - 16, y + rand() * 23 - 11);
    c.stroke();
  }
  const uv = [],
    { position: pos, normal } = geometry.attributes;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    uv.push(
      (Math.abs(normal.getX(i)) > 0.5 ? z : x) * 0.51,
      (Math.abs(normal.getY(i)) > 0.55 ? z : y) * 0.51,
    );
  }
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const texture = new T.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  const paint = new T.MeshLambertMaterial({ map: texture, vertexColors: true });
  paint.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying float frostHeight;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfrostHeight=position.y;",
      );
    s.fragmentShader =
      "varying float frostHeight;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat grit=texture2D(map,vMapUv*0.31).r; float snow=(1.-smoothstep(.02,.19,frostHeight-(grit-.85)*1.67))*smoothstep(.002,.055,frostHeight); diffuseColor.rgb=mix(diffuseColor.rgb*1.11,vec3(.75,.88,.91),snow*.6);",
      );
  };
  return paint;
}

function pennants(scene) {
  const cords = [],
    pos = [],
    colors = [],
    wave = [];
  const palette = [0x3587bc, 0xfcf7ed, 0xe25930, 0x379f82, 0xfbb636];
  const span = (a, b, dip, count) => {
    const point = (t) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 4 * dip * t * (1 - t),
      a[2] + (b[2] - a[2]) * t,
    ];
    for (let i = 0; i < count; i++) {
      cords.push(...point(i / count), ...point((i + 1) / count));
      if (i % 6 === 0) continue;
      const left = point((i + 0.16) / count),
        right = point((i + 0.86) / count);
      const col = new T.Color(palette[i % 5]);
      for (const [p, d] of [
        [left, 0],
        [right, 0],
        [left, 1],
        [left, 1],
        [right, 0],
        [right, 1],
      ]) {
        pos.push(p[0], p[1] - 0.63 * d, p[2]);
        colors.push(col.r, col.g, col.b);
        wave.push(d);
      }
    }
  };
  span([-14, 6.3, -14], [3, 10, -26], 2.2, 23);
  span([14, 6.3, 14], [26, 9, 12], 1.65, 15);
  span([-25, 8, 7], [-14, 6.3, -14], 2.3, 24);
  span([3, 10, -26], [26, 9, 12], 3.6, 43);
  span([-25, 8, 7], [14, 6.3, 14], 3, 46);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("flutter", new T.Float32BufferAttribute(wave, 1));
  const lines = new T.BufferGeometry();
  lines.setAttribute("position", new T.Float32BufferAttribute(cords, 3));
  scene.add(
    new T.LineSegments(lines, new T.LineBasicMaterial({ color: 0x273d49 })),
  );
  const cloth = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const time = { value: 0 },
    gust = { value: 0 };
  cloth.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.uniforms.gust = gust;
    s.vertexShader =
      "attribute float flutter;uniform float time;uniform float gust;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
    float a=time*4.+position.x*.81+position.z*.65;
    float v=sin(a)*.12+sin(2.35*a)*.052;
    transformed.x-=flutter*(.21+.32*gust+v);
    transformed.y+=flutter*(.05+.28*gust+.6*v);
    transformed.z+=flutter*(.04+.12*gust+sin(a*2.)*.108);
   `,
      );
  };
  scene.add(new T.Mesh(geo, cloth));
  return (t, s) => {
    time.value = t * 0.001;
    gust.value = s;
  };
}

function tracks(scene) {
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 128;
  const c = tile.getContext("2d");
  c.fillStyle = "#fff";
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const f = i < 3 || i > 5 ? 19 : 13;
      c.save();
      c.translate(32 + side * 4, 12 + i * 11);
      c.rotate(-side * 0.42);
      c.fillRect(side < 0 ? -f : 0, -3, f, 7);
      c.restore();
    }
  }
  const tracks = new T.InstancedMesh(
    new T.PlaneGeometry(0.205, 0.367).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(tile),
      color: 0x537087,
      transparent: true,
      opacity: 0.47,
      depthWrite: false,
    }),
    140,
  );
  tracks.frustumCulled = false;
  scene.add(tracks);
  const matrix = new T.Object3D(),
    last = new Map(),
    footsteps = [];
  let cycle = 0;
  return (ps, dt, storm) => {
    for (const p of ps) {
      const loc = last.get(p.id),
        d = loc ? distance(loc, p) : Infinity;
      if (d < 0.8 && !p.dead) continue;
      const stride = -(loc?.stride || 1);
      last.set(p.id, { x: p.x, z: p.z, stride });
      if (d > 2 || p.dead) continue;
      const a = Math.atan2(p.x - loc.x, loc.z - p.z);
      footsteps[cycle++ % 140] = {
        x: p.x + 0.138 * stride * Math.cos(a),
        z: p.z + 0.138 * stride * Math.sin(a),
        a: a + 0.085 * stride,
        life: 1,
      };
    }
    let count = 0;
    for (const f of footsteps) {
      if (f.life < 0.04) continue;
      f.life -= dt * (0.000068 + storm * 0.00041);
      matrix.position.set(f.x, 0.012, f.z);
      matrix.rotation.y = -f.a;
      matrix.scale.setScalar(Math.min(1, f.life * 2));
      matrix.updateMatrix();
      tracks.setMatrixAt(count++, matrix.matrix);
    }
    tracks.count = count;
    tracks.instanceMatrix.needsUpdate = true;
  };
}
export function winter(scene) {
  const flags = pennants(scene),
    boots = tracks(scene);
  const base = new T.Mesh(
    new T.RingGeometry(1.58, 1.62, 56),
    new T.MeshBasicMaterial({
      color: 0xff8d41,
      transparent: true,
      depthWrite: false,
    }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.set(RELAY.x, 0.028, RELAY.z);
  scene.add(base);
  const red = new T.MeshBasicMaterial({ color: 0xff5113 });
  for (const [x, z] of [
    [3, -26],
    [-25, 7],
    [26, 12],
  ]) {
    const lamp = new T.Mesh(new T.SphereGeometry(0.24, 8, 5), red);
    lamp.position.set(x, 18.24, z);
    scene.add(lamp);
  }
  return (ps, t, dt, storm) => {
    flags(t, storm);
    boots(ps, dt, storm);
    const wave = (t % 2600) / 2600;
    base.scale.setScalar(1 + wave * 1.72);
    base.material.opacity = 0.8 * (1 - wave);
    red.color.setHex(t % 2400 < 380 ? 0xffc070 : 0xae1e09);
  };
}
