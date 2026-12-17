import { prefs } from "../preferences.js";
import { clamp, angle } from "./map.js";

export function controls(root, blocked, board) {
  const abort = new AbortController();
  const bind = (el, type, fn) =>
    el.addEventListener(type, fn, { signal: abort.signal });
  const stick = root.querySelector("#stick"),
    knob = stick.firstElementChild;
  const keys = new Set();
  let thumb, look, trigger, stamp;
  const state = {
    yaw: 0,
    tilt: 0,
    sx: 0,
    sy: 0,
    ads: false,
    pulse: false,
    reload: false,
    fire: false,
    tap: false,
  };
  let strafe = 0,
    forward = 0;
  function shift(dx, dy) {
    const r = stick.clientWidth * 0.35,
      ratio = Math.max(1, Math.hypot(dx, dy) / r);
    strafe = dx / ratio / r;
    forward = -dy / ratio / r;
    knob.style.transform =
      "translate(" + dx / ratio + "px," + dy / ratio + "px)";
    stick.classList.toggle("moving", strafe !== 0 || forward !== 0);
  }
  function point(e) {
    const box = stick.getBoundingClientRect();
    shift(
      e.clientX - box.left - box.width / 2,
      e.clientY - box.top - box.height / 2,
    );
  }
  function turn(e) {
    const sensitivity =
      ((state.ads ? 1.26 : 2.35) * prefs.sensitivity) / 100 / root.clientWidth;
    const dx = e.clientX - look.x,
      dy = e.clientY - look.y;
    state.yaw = angle(state.yaw + dx * sensitivity);
    state.tilt = clamp(state.tilt - dy * sensitivity * 0.58, -0.85, 0.85);
    stamp = performance.now();
    look.x = e.clientX;
    look.y = e.clientY;
  }
  function clear() {
    if (thumb !== undefined) shift(0, 0);
    thumb = look = trigger = undefined;
    keys.clear();
    Object.assign(state, {
      sx: 0,
      sy: 0,
      fire: false,
      tap: false,
      pulse: false,
      reload: false,
      ads: false,
    });
  }
  bind(root, "pointerdown", (e) => {
    const target = e.target.closest("button")?.id;
    if (target === "aExit" || e.target.closest("#aBoard")) return;
    if (target === "aScore") {
      board();
      return;
    }
    if (blocked()) return;
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    if (target === "aPulse") {
      state.pulse = true;
      return;
    }
    if (target === "aAim" || e.button === 2) {
      state.ads = !state.ads;
      return;
    }
    if (target === "aReload") {
      state.reload = true;
      return;
    }
    if (e.target.closest("#stick")) {
      if (thumb === undefined) {
        thumb = e.pointerId;
        point(e);
      }
      return;
    }
    if (target === "aFire" || (e.pointerType === "mouse" && e.button === 0)) {
      trigger = e.pointerId;
      state.tap = true;
    }
    if (!look || target === "aFire")
      look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  bind(root, "pointermove", (e) => {
    if (e.pointerId === thumb) point(e);
    if (e.pointerId === look?.id) turn(e);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    bind(root, type, (e) => {
      if (e.pointerId === thumb) {
        shift(0, 0);
        thumb = undefined;
      }
      if (e.pointerId === look?.id) look = undefined;
      if (e.pointerId === trigger) trigger = undefined;
    });
  const keymap = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "Space",
    "KeyE",
    "KeyQ",
    "KeyR",
    "Tab",
  ];
  bind(window, "keydown", (e) => {
    if (!keymap.includes(e.code)) return;
    if (e.code === "Tab" && !e.repeat && !e.altKey) {
      e.preventDefault();
      board();
      return;
    }
    if (blocked()) return;
    e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "KeyE") state.ads = !state.ads;
    if (e.code === "KeyR") state.reload = true;
    if (e.code === "KeyQ") state.pulse = true;
    if (e.code === "Space") state.tap = true;
  });
  bind(window, "keyup", (e) => keys.delete(e.code));
  bind(window, "blur", clear);
  bind(document, "visibilitychange", clear);
  function update(dt, t) {
    if (blocked()) {
      clear();
      return;
    }
    state.sx = clamp(strafe + keys.has("KeyD") - keys.has("KeyA"), -1, 1);
    state.sy = clamp(forward + keys.has("KeyW") - keys.has("KeyS"), -1, 1);
    state.fire = trigger !== undefined || keys.has("Space");
    const speed =
      (dt * (state.ads ? 0.0011 : 0.00215) * prefs.sensitivity) / 100;
    state.yaw = angle(
      state.yaw + speed * (keys.has("ArrowRight") - keys.has("ArrowLeft")),
    );
    const vert = keys.has("ArrowUp") - keys.has("ArrowDown");
    if (vert) {
      state.tilt = clamp(state.tilt + speed * 0.5 * vert, -0.85, 0.85);
      stamp = t;
    }
    // Let go after a swipe to return to eye level, unless zoomed in.
    if (!look && !state.ads && t - stamp > 450)
      state.tilt *= Math.exp(-dt * 0.004);
    if (Math.abs(state.tilt) < 0.0001) state.tilt = 0;
  }
  return {
    state,
    clear,
    update,
    stop() {
      abort.abort();
      clear();
    },
  };
}
