import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  createIcons,
  X,
  Camera,
  RotateCw,
  Crosshair,
  Skull,
  Heart,
  Scan,
  Pause,
  Play,
} from "lucide";
import { operators, walk } from "./arena/operator.js";
import { waves } from "./survival-game.js";
import { prefs, buzz } from "./preferences.js";
import { sound } from "./audio.js";
import { orientation, delta } from "./ground.js";
import { weaponMotion, smoothHeading } from "./motion.js";
import { context, sight, label } from "./field.js";
import { burst } from "./gear.js";
import "./royale.css";
import "./survival.css";

const $ = (id) => document.getElementById(id);
const rad = Math.PI / 180;
export function survival({ home, wake, loadWeapon }) {
  const root = $("ground"),
    video = $("camera"),
    world = $("world"),
    fx = $("fx");
  root.innerHTML = `
 <section class="gCard" id="gSetup">
 <div class="gHead"><img src="/mark.svg" alt=""><h2>Solo AR</h2><button data-s="exit" aria-label="Back"><i data-lucide="x"></i></button></div>
 <p>One life. Clear waves of bots before they fire. Turn or swipe to aim and hold fire. Three hits take one down.</p>
 <p>Stay still in a clear space. Point the camera ahead at eye level. Video stays on this device.</p>
 <div class="gRow"><button id="sStart" class="gHot" data-s="start"><i data-lucide="camera"></i>Start survival</button></div><small id="sStatus" role="status"></small></section>
 <section id="gHud" hidden>
 <button id="gExit" data-s="pause" aria-label="Pause"><i data-lucide="pause"></i></button>
 <div id="gScore"><div>Wave <strong id="sWave">1</strong><i data-lucide="skull"></i><strong id="sKills">0</strong></div></div>
 <div id="gVitals"><i data-lucide="heart"></i><strong id="gHealth"></strong><span id="gAmmo"></span></div>
 <button id="gPulse" class="pad" data-s="centre" aria-label="Recenter aim"><i data-lucide="scan"></i></button>
 <button id="gReload" class="pad" data-s="reload" aria-label="Reload"><i data-lucide="rotate-cw"></i></button>
 <button id="gFire" aria-label="Hold to fire"><i data-lucide="crosshair"></i></button></section>
 <section class="gCard" id="gBoard" hidden>
 <div class="gHead"><img src="/mark.svg" alt="">Solo AR</div>
 <h2 id="gResult"></h2><p id="gDetail"></p>
 <div class="gRow"><button class="gHot" data-s="resume"><i data-lucide="play"></i><span id="sResume">Resume</span></button><button data-s="exit">Leave</button></div></section>`;
  root.hidden = false;
  createIcons({
    root,
    icons: { X, Camera, RotateCw, Crosshair, Skull, Heart, Scan, Pause, Play },
  });
  const abort = new AbortController(),
    on = (el, type, fn) =>
      el.addEventListener(type, fn, { signal: abort.signal });
  const hud = $("gHud"),
    board = $("gBoard"),
    setup = $("gSetup");
  const canvas = document.createElement("canvas");
  canvas.id = "sBots";
  world.insertBefore(canvas, $("weapon"));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(52, 1, 0.08, 30);
  const light = new T.DirectionalLight(0xfff4dd, 2.4);
  light.position.set(-3, 6, 4);
  scene.add(light, new T.HemisphereLight(0xe4f4ff, 0xa4a8b8, 1.8));
  camera.position.y = 1.32;
  let stream,
    renderer,
    weapon,
    actors,
    session,
    frameId,
    closed = false,
    playing = false,
    loading = false;
  let drag,
    trigger,
    previous = 0,
    offset = 0,
    tilt = 0,
    heading = 0,
    pitch = 0,
    yaw = 0,
    elevation = 0,
    base,
    sway = weaponMotion(),
    target;
  function direction(e) {
    if (!playing) return;
    const data = orientation(e);
    if (!data) return;
    base ??= data;
    heading = delta(data.yaw - base.yaw);
    pitch = data.pitch - base.pitch;
  }
  on(window, "deviceorientation", direction);
  function clear() {
    trigger = drag = null;
  }
  function stopCamera() {
    stream?.getTracks().forEach((track) => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
    stream = null;
  }
  function pause() {
    if (!playing) return;
    playing = false;
    clear();
    cancelAnimationFrame(frameId);
    const g = session.game;
    if (!g.hp) stopCamera();
    else stream.getTracks().forEach((track) => (track.enabled = false));
    hud.hidden = true;
    board.hidden = false;
    fx.hidden = true;
    $("gResult").textContent = g.hp ? "Paused" : "Eliminated";
    $("gDetail").textContent =
      (prefs.name || "Player") +
      " · Wave " +
      g.wave +
      " · " +
      g.kills +
      " kills";
    $("sResume").textContent = g.hp ? "Resume" : "Play again";
  }
  function play() {
    setup.hidden = board.hidden = true;
    world.hidden = hud.hidden = video.hidden = fx.hidden = false;
    $("weapon").hidden = !weapon;
    $("field").hidden = true;
    previous = 0;
    playing = true;
    wake();
    frameId = requestAnimationFrame(render);
  }
  async function start() {
    if (loading || closed) return;
    loading = true;
    board.hidden = true;
    setup.hidden = false;
    $("sStart").disabled = true;
    $("sStatus").textContent = "Opening camera…";
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw Error("Open the HTTPS link in Safari or Chrome.");
      try {
        window.DeviceOrientationEvent?.requestPermission?.().catch(() => {});
      } catch {
        /* Swipe aiming remains available. */
      }
      const local = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: prefs.low ? 854 : 1280 },
          height: { ideal: prefs.low ? 480 : 720 },
          frameRate: { ideal: 30 },
        },
      });
      if (closed) {
        local.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = local;
      on(stream.getVideoTracks()[0], "ended", () => {
        if (!closed) home();
      });
      video.srcObject = stream;
      video.style.filter = "none";
      video.style.setProperty("--mirror", 1);
      video.style.setProperty("--zoom", 1);
      await video.play();
      if (closed) return;
      $("sStatus").textContent = "Loading operators…";
      if (!actors) {
        const [glb, draw] = await Promise.all([
          new GLTFLoader().loadAsync("/operator.glb"),
          loadWeapon(),
        ]);
        if (closed) return;
        weapon = draw;
        renderer = new T.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: !prefs.low,
        });
        const make = operators(scene, glb);
        actors = [make(), make(), make()];
      }
      session = waves();
      target = null;
      base = undefined;
      offset = tilt = yaw = elevation = heading = pitch = 0;
      sway = weaponMotion();
      play();
    } catch (e) {
      if (!closed) {
        stopCamera();
        $("sStatus").textContent =
          e.name === "NotAllowedError"
            ? "Allow camera access, then try again."
            : !navigator.mediaDevices?.getUserMedia
              ? e.message
              : "Camera or 3D unavailable. Close other camera apps and retry.";
      }
    } finally {
      loading = false;
      if (!closed) $("sStart").disabled = false;
    }
  }
  function action(key) {
    if (key === "exit") home();
    if (key === "start") start();
    if (key === "pause") pause();
    if (key === "resume") {
      if (!session.game.hp) return start();
      stream.getTracks().forEach((t) => (t.enabled = true));
      play();
    }
    if (key === "reload" && playing) session.reload();
    if (key === "centre" && playing) {
      const bot = session.game.bots.find((b) => b.hp);
      offset = bot ? bot.bearing / rad : 0;
      tilt = heading = pitch = yaw = elevation = 0;
      base = undefined;
    }
  }
  on(root, "click", (e) => action(e.target.closest("[data-s]")?.dataset.s));
  on(hud, "pointerdown", (e) => {
    if (!playing || e.target.closest("[data-s]")) return;
    hud.setPointerCapture(e.pointerId);
    if (e.target.closest("#gFire")) {
      trigger = e.pointerId;
      fire();
    }
    if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  on(hud, "pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    const scale =
      (prefs.sensitivity * 0.52) / Math.min(hud.clientHeight, hud.clientWidth);
    offset = delta(offset - (e.clientX - drag.x) * scale);
    tilt = T.MathUtils.clamp(tilt + (e.clientY - drag.y) * scale, -45, 45);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    on(hud, type, (e) => {
      if (trigger === e.pointerId) trigger = null;
      if (drag?.id === e.pointerId) drag = null;
    });
  on(document, "visibilitychange", () => {
    if (document.hidden) pause();
  });
  on(window, "blur", clear);
  on(window, "keydown", (e) => {
    if (!playing || e.repeat) return;
    if (e.code === "Space") {
      e.preventDefault();
      trigger = "key";
      fire();
    }
    if (e.code === "KeyR") session.reload();
  });
  on(window, "keyup", (e) => {
    if (e.code === "Space") trigger = null;
  });
  function fire() {
    if (session.shoot(target)) {
      sound("shot");
      buzz();
      if (target && session.game.hit === session.game.time)
        sound(target.hp ? "hit" : "down");
      if (session.game.reload) sound("reload");
    }
  }

  const point = new T.Vector3();
  function stat(id, value) {
    const el = $(id);
    if (el.textContent !== String(value)) el.textContent = value;
  }
  function render(t) {
    if (!playing || closed) return;
    frameId = requestAnimationFrame(render);
    if (prefs.low && t - previous < 32) return;
    const dt = previous ? Math.min(85, t - previous) : 0;
    previous = t;
    const w = hud.clientWidth,
      h = hud.clientHeight;
    if (!w || !h) return;
    if (
      canvas.width !== Math.round(w * ratio(w, h)) ||
      canvas.height !== Math.round(h * ratio(w, h))
    ) {
      renderer.setSize(
        Math.round(w * ratio(w, h)),
        Math.round(h * ratio(w, h)),
        false,
      );
      camera.aspect = w / h;
      camera.fov =
        (2 * Math.atan(Math.tan(26 * rad) * Math.max(1, h / w))) / rad;
      camera.updateProjectionMatrix();
    }
    yaw = smoothHeading(yaw, heading, dt);
    elevation = smoothHeading(elevation, pitch, dt);
    const turn = delta(yaw + offset),
      look = T.MathUtils.clamp(elevation + tilt, -65, 65);
    camera.rotation.set(look * rad, -turn * rad, 0, "YXZ");
    camera.updateMatrixWorld();
    const g = session.game;
    session.step(dt, turn * rad);
    const now = g.time;
    if (dt > 0 && g.hurt === now) {
      sound("incoming");
      buzz("hurt");
    }
    if (!g.hp) {
      pause();
      return;
    }
    const c = context(fx, w, h),
      cx = w / 2,
      cy = h / 2;
    let guide = null;
    target = null;
    for (const a of actors) a.root.visible = false;
    for (const b of g.bots) {
      if (!b.actor) {
        const a = (b.actor = actors.find(
          (a) => !g.bots.some((bot) => bot.actor === a),
        ));
        a.phase = b.seed;
        a.speed = 0;
      }
      const a = b.actor,
        angle = b.bearing;
      a.root.visible = true;
      a.root.position.set(
        Math.sin(angle) * b.range,
        0,
        -Math.cos(angle) * b.range,
      );
      a.root.rotation.y = Math.PI - angle;
      a.shoot = b.shot;
      walk(a, b.hp ? b.travel : 0, dt, false, 0, now, b.seed);
      const fall = b.hp ? 0 : Math.min(1, (now - b.down) / 480);
      a.body.rotation.x = fall * fall * 1.55;
      a.body.position.y = -fall * 0.32;
      a.flash.visible = !prefs.quiet && now - b.shot < 85;
      a.dot.visible = !!b.hp && b.fireAt - now < 850;
      a.dot.rotation.y = now * 0.004;
      a.mat.emissive.setHex(
        now - b.hurt < 110 ? 0xe94411 : a.dot.visible ? 0x6a2100 : 0x08121c,
      );
      if (!b.hp) continue;
      const dx = delta(angle / rad - turn);
      const depth = -point
        .copy(a.root.position)
        .setY(1.1)
        .applyMatrix4(camera.matrixWorldInverse).z;
      point.applyMatrix4(camera.projectionMatrix);
      if (depth < 0.1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) {
        guide ??=
          Math.abs(dx) > 30
            ? dx > 0
              ? "Turn right →"
              : "← Turn left"
            : look > 0
              ? "Aim down"
              : "Aim up";
        continue;
      }
      const x = cx * (1 + point.x),
        y = cy * (1 - point.y);
      const unit = (cy * camera.projectionMatrix.elements[5]) / depth;
      if (
        Math.abs(x - cx) < Math.max(14, unit * 0.36) &&
        Math.abs(y - cy) < unit * 0.77 &&
        (!target || b.range < target.range)
      )
        target = b;
      const barY = Math.max(12, y - unit * 0.97);
      c.fillStyle = "#04111edb";
      c.fillRect(x - 22, barY, 44, 6);
      c.fillStyle = a.dot.visible ? "#ff6525" : "#eefaff";
      c.fillRect(x - 21, barY + 1, 14 * b.hp, 4);
    }
    if (trigger != null) fire();
    renderer.render(scene, camera);
    const age = now - g.shot,
      kick = prefs.quiet ? 0 : Math.exp(-age / 82);
    weapon?.({
      w,
      h,
      t,
      ads: 0,
      down: 0,
      shot: age,
      kick,
      reload: g.reload ? 1 - (g.reload - now) / 1350 : 0,
      ...sway(turn, look, dt),
    });
    sight(c, cx, cy, !!target, kick, 0, 1 - (now - g.hit) / 190, "tag");
    if (!prefs.quiet) {
      burst(c, cx, cy, (now - g.hit) / 255, "#ff8542", 44);
      if (now - g.hurt < 300) {
        c.strokeStyle =
          "rgba(255,80,45," + 0.7 * (1 - (now - g.hurt) / 300) + ")";
        c.lineWidth = 24;
        c.strokeRect(0, 0, w, h);
      }
    }
    let note = g.reload
      ? "Reloading"
      : !g.bots.length
        ? "Wave " + g.wave
        : guide;
    if (note) label(c, note, cx, Math.max(72, h * 0.23), 13);
    stat("sWave", g.wave);
    stat("sKills", g.kills);
    stat("gHealth", g.hp);
    stat("gAmmo", g.ammo + " / 24");
  }
  function ratio(w, h) {
    return Math.min(
      devicePixelRatio,
      prefs.low ? 0.85 : 1.35,
      Math.sqrt(1000000 / (w * h)),
    );
  }
  return {
    escape() {
      if (playing) pause();
      else home();
    },
    stop() {
      closed = true;
      abort.abort();
      cancelAnimationFrame(frameId);
      stopCamera();
      const resources = new Set();
      scene.traverse((o) => {
        if (o.isMesh) {
          resources.add(o.geometry);
          resources.add(o.material);
          if (o.material.map) resources.add(o.material.map);
        }
      });
      for (const r of resources) r.dispose();
      renderer?.dispose();
      canvas.remove();
      root.replaceChildren();
      root.hidden = true;
      fx.hidden = false;
    },
  };
}
