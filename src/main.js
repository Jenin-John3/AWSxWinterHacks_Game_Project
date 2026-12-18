import "./hud.css";
import { GUNS } from "./arena/map.js";
import "./portrait.css";
import "./landscape.css";
import "./alpine.css";
import { paintBody } from "./thermal.js";
import { tintPose } from "./gear.js";
import { cleanName } from "./identity.js";
import { prefs, remember, buzz } from "./preferences.js";
import {
  Bot,
  createIcons,
  MountainSnow,
  Info,
  Settings,
  Volume2,
  VolumeX,
  Maximize,
  CircleHelp,
  Crosshair,
  ChevronsRight,
  ChevronRight,
  ScanLine,
  Scan,
  Target,
  BookOpen,
  RotateCw,
  Signal,
  Waves,
  Menu,
  X,
  Copy,
  Camera as CamIcon,
  ShieldCheck,
  ArrowRight,
  LogOut,
  RefreshCw,
  SwitchCamera,
  Globe,
  SlidersHorizontal,
  Check,
} from "lucide";
import QRCode from "qrcode";
import { Field, context, snowfall, preloadRange } from "./field.js";
import { Camera } from "./camera.js";
import { Link } from "./network.js";
import { onlinePlay, practiceOnly } from "./endpoint.js";
import { rules as R, phase, loaded } from "./rules.js";
import { project, onTarget } from "./pose.js";
import { unlock, sound, wind, setMuted } from "./audio.js";

const $ = (id) => document.getElementById(id);
const app = $("app"),
  menu = $("menu"),
  panel = $("panel"),
  overlay = $("overlay"),
  world = $("world"),
  hud = $("hud"),
  video = $("camera"),
  fx = $("fx");
const field = new Field(video, fx, $("field"));
const icons = {
  Bot,
  MountainSnow,
  Info,
  Settings,
  Volume2,
  VolumeX,
  Maximize,
  CircleHelp,
  Crosshair,
  ChevronsRight,
  ChevronRight,
  ScanLine,
  Scan,
  Target,
  BookOpen,
  RotateCw,
  Signal,
  Waves,
  Menu,
  X,
  Copy,
  Camera: CamIcon,
  ShieldCheck,
  ArrowRight,
  LogOut,
  RefreshCw,
  SwitchCamera,
  Globe,
  SlidersHorizontal,
  Check,
};
const refresh = () => createIcons({ icons });
const icon = (k) => '<i data-lucide="' + k + '"></i>';
const action = (act, label, ic = "arrow-right", primary = true) =>
  '<button class="action ' +
  (primary ? "primary" : "") +
  '" data-act="' +
  act +
  '">' +
  icon(ic) +
  label +
  icon("chevron-right") +
  "</button>";
const close = (act) =>
  '<button class="icon" data-act="' +
  act +
  '" aria-label="Close">' +
  icon("x") +
  "</button>";
function sheet(dest, label, title, html, back = "back") {
  dest.innerHTML =
    '<section class="sheet"><div class="sheethead"><div class="label">' +
    label +
    "</div>" +
    close(back) +
    "</div><h2>" +
    title +
    "</h2>" +
    html +
    "</section>";
  dest.hidden = false;
  refresh();
}
function dialog(title, html, label = "WHITEOUT / FIELD OPS") {
  firing = false;
  sheet(overlay, label, title, html, "dismiss");
}
let toastTimer;
function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3400);
}
let ground,
  arena,
  launch = 0,
  gun = 0;
try {
  gun = Number(localStorage.getItem("whiteout-gun")) || 0;
} catch {}
if (!GUNS[gun]) gun = 0;
let screen = "home",
  link,
  r,
  seat = 0,
  cam,
  weaponDraw,
  weaponPromise,
  online = true,
  connected = true,
  muted = false,
  modelReady = false,
  engine = "",
  invite = "",
  firing = false,
  lastRound = 0,
  finished = false;
let lastTime = 0,
  lastHud = "",
  lastWind = -1,
  repeatAt = 0,
  tapPending = false,
  keepAwake;
const validCode = (x) => /^[A-HJ-NP-Z2-9]{6}$/.test(x);
function show(name) {
  screen = name;
  $("arena").hidden = name !== "arena";
  menu.hidden = name !== "home";
  panel.hidden = true;
  overlay.hidden = true;
  world.hidden = name !== "preview" && name !== "playing";
  hud.hidden = name !== "playing";
  app.className = name;
  video.hidden = !cam;
  $("weapon").hidden = name !== "playing";
  $("field").hidden = name !== "playing";
}
function loadWeapon() {
  return (weaponPromise ??= import("./rifle.js")
    .then((m) => (weaponDraw = m.createWeapon($("weapon"))))
    .catch((e) => {
      console.warn(e);
      toast("3D unavailable. Using the flat sight.");
    }));
}
async function wake() {
  try {
    if (!keepAwake && navigator.wakeLock)
      keepAwake = await navigator.wakeLock.request("screen");
    keepAwake?.addEventListener("release", () => (keepAwake = null));
  } catch {}
}
function home() {
  launch++;
  ground?.stop();
  ground = null;
  arena?.stop();
  arena = null;
  if ($("weapon").parentNode !== world)
    world.insertBefore($("weapon"), world.querySelector(".vignette"));
  firing = false;
  tapPending = false;
  field.reset();
  wind(0);
  lastWind = -1;
  lastRound = 0;
  finished = false;
  modelReady = false;
  keepAwake?.release();
  link?.close();
  link = null;
  cam?.shutdown();
  cam = null;
  r = null;
  invite = "";
  connected = online = true;
  lastHud = "";
  history.replaceState(null, "", location.pathname);
  show("home");
}
function loadout() {
  const rows = GUNS.map(
    (g, i) =>
      '<button class="loadout ' +
      (i === gun ? "chosen" : "") +
      '" aria-pressed="' +
      (i === gun) +
      '" data-act="select' +
      i +
      '">' +
      '<span class="gunNum">0' +
      (i + 1) +
      "</span><span><strong>" +
      g.name +
      "</strong> · " +
      g.type +
      "<small>" +
      g.damage +
      " DMG &nbsp; / &nbsp; " +
      g.mag +
      " RDS &nbsp; / &nbsp; " +
      g.zoom +
      "×</small></span>" +
      icon(i === gun ? "check" : "chevron-right") +
      "</button>",
  ).join("");
  dialog(
    "Loadout",
    '<div id="inspect">Loading model…</div>' +
      rows +
      action("arena", onlinePlay() ? "Global arena" : "Local arena", "globe") +
      (onlinePlay()
        ? '<button class="plain" data-act="practice">Practise offline with bots</button>'
        : ""),
    "SPITI RELAY / ARMOURY",
  );
  const mount = $("inspect");
  import("./rifle.js")
    .then((m) => {
      if (mount.isConnected && !overlay.hidden) m.inspectWeapon(mount, gun);
    })
    .catch(() => {
      mount.hidden = true;
    });
}
async function playArena(offline = false) {
  show("deploy");
  const key = ++launch;
  sheet(
    panel,
    offline ? "LOCAL ARENA / BOT PRACTICE" : "GLOBAL ARENA / NO CAMERA",
    "Spiti Relay",
    "<p>Preparing the mountain outpost…</p><div class='progress'></div>",
  );
  wake();
  try {
    const [mod, weapon] = await Promise.all([
      import("./arena/client.js"),
      loadWeapon(),
    ]);
    if (key !== launch) return;
    const scene = await mod.prepareScene($("land"));
    if (key !== launch) return;
    $("arena").insertBefore($("weapon"), $("air"));
    show("arena");
    $("weapon").hidden = !weapon;
    arena = mod.play({
      scene,
      weapon,
      gun,
      offline,
      toast,
      paused: () => !overlay.hidden,
    });
  } catch (e) {
    if (key !== launch) return;
    console.warn("Outpost unavailable", e);
    home();
    dialog(
      "Map unavailable",
      "<p>Check your connection and enable WebGL 2 in your browser. You can also try the firing range.</p>" +
        action("arena", "Retry", "refresh-cw") +
        action("goRange", "Firing range", "target", false),
    );
  }
}
function joinForm(code = "") {
  show("join");
  sheet(
    panel,
    "DUEL / 02",
    "Join duel",
    '<p>Enter the six characters on your friend’s phone.</p><form id="joinForm"><input id="code" class="entry" aria-label="Room code" required minlength="6" maxlength="6" autocorrect="off" spellcheck="false" autocapitalize="characters" autocomplete="off" placeholder="ABC234">' +
      action("submit", "Join duel", "scan-line") +
      "</form>",
  );
  $("code").value = code;
  $("code").oninput = (e) =>
    (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
  $("joinForm").onsubmit = (e) => {
    e.preventDefault();
    const value = $("code").value.toUpperCase();
    if (!validCode(value))
      return toast("Check your room code. Use A–Z except I and O, and 2–9.");
    connect({ action: "join", code: value });
  };
  if (!code) $("code").focus();
}
function connect(command) {
  if (practiceOnly) return toast("This preview has local practice only.");
  if (!navigator.onLine)
    return toast(
      "Connect to the internet to use this mode. Local arena is available offline.",
    );
  show("connect");
  sheet(
    panel,
    "PRIVATE SESSION",
    "Connecting…",
    "<p>Finding the match server.</p>",
  );
  loadWeapon();
  if (command.mode === "range") preloadRange();
  if (prefs.name) command.name = prefs.name;
  if (command.mode === "duel" && prefs.size > 2) command.size = prefs.size;
  link = new Link(
    command,
    packet,
    (ok) => {
      connected = ok;
      if (!ok) {
        firing = false;
        toast("Reconnecting…");
      }
    },
    (message) => {
      const retry = command.action === "join" && screen === "connect";
      if (screen === "summary") {
        link.close();
        link = null;
        const again = panel.querySelector('[data-act="again"]');
        if (again) again.disabled = true;
        toast("Room closed. Your result is saved here.");
        return;
      }
      home();
      if (retry) joinForm(command.code);
      toast(message);
    },
  );
}
function packet(m) {
  const previous = r;
  r = m.state;
  seat = m.seat;
  if (m.engine) engine = m.engine;
  if (m.online) {
    online = m.online.every(Boolean);
    if (!online) {
      firing = false;
      toast("Opponent reconnecting…");
    }
  }
  if (!r.start) {
    if (screen === "connect" || screen === "lobby") lobby();
    if (screen === "preview" && $("previewStatus")) updatePreview();
    return;
  }
  if (lastRound !== r.round) {
    lastRound = r.round;
    finished = false;
    field.reset();
    lastHud = "";
    firing = false;
    repeatAt = 0;
    show("playing");
    if (cam) {
      cam.stream.getVideoTracks().forEach((track) => (track.enabled = true));
      video.play().catch(() => {});
      cam.reset();
    }
    wake();
    sound("tap");
  }
  const e = m.event;
  if (e && e.action === "fire") {
    const t = performance.now();
    if (e.hit === "down") {
      field.killAt = t;
      field.killText =
        r.players[e.seat].name + "  ›  " + r.players[e.target].name;
    }
    if (e.seat === seat) {
      if (["tag", "down", "block"].includes(e.hit)) {
        field.impact = t;
        field.outcome = e.hit;
        field.damage = e.damage;
        sound(e.hit === "down" ? "down" : "hit");
      }
    } else if (e.target === seat && ["tag", "down"].includes(e.hit)) {
      field.hurt = t;
      sound("incoming");
      buzz("hurt");
      if (e.hit === "down") {
        field.aim = false;
        firing = false;
      }
    }
  }
  const p = r.players[seat];
  if (previous && p.reloadAt > previous.players[seat].reloadAt) sound("reload");
  if (e?.seat === seat && e.action === "pulse") sound("pulse");
  if (finished && e?.action === "rematch") results();
}
const privacy =
  '<div class="note">' +
  icon("shield-check") +
  "Camera stays on your phone. No recording.</div>";
function lobby() {
  show("lobby");
  const duel = r.mode === "duel",
    range = r.mode === "range",
    host = duel && !seat;
  invite = location.origin + location.pathname + "#join=" + r.code;
  let html = "";
  if (host && r.players.length < r.capacity) {
    html =
      '<div class="invite"><div><div class="code">' +
      r.code +
      '</div><button class="plain" data-act="copy">' +
      icon("copy") +
      ' Copy invite</button></div><img id="qr" alt="Scan to join"></div>';
  } else if (duel)
    html =
      '<div class="line"><span>ROOM ' +
      r.code +
      "</span><b>" +
      (r.players.length + " / " + r.capacity + " JOINED") +
      "</b></div>";
  if (duel)
    html +=
      "<p>" +
      r.players
        .map(
          (q, i) =>
            q.name + (i === seat ? " (you)" : "") + (q.ready ? " ✓" : ""),
        )
        .join(" · ") +
      " / " +
      r.capacity +
      " seats</p>";
  if (range) {
    html +=
      "<p>Hit moving plates for 45 seconds. Tap a target or use your mouse. Press <strong>R</strong> to reload and <strong>Q</strong> to clear a whiteout.</p>" +
      action("ready", "Start drill", "target");
  } else {
    html +=
      "<p>" +
      (duel
        ? "First to <strong>3 eliminations</strong> wins. "
        : "Score as many torso hits as you can in <strong>30 seconds</strong>. ") +
      "Play with a willing partner in a clear, private space. Stay in place and keep others out of frame.</p>" +
      privacy +
      action("camera", "Enable camera", "camera");
  }
  sheet(
    panel,
    range ? "TRAINING / 45s" : duel ? "CAMERA DUEL / 90s" : "PRACTICE / 30s",
    range
      ? "Firing range"
      : duel
        ? host && r.players.length < 2
          ? "Invite a rival"
          : "Rival connected"
        : "Solo camera",
    html,
  );
  const qr = $("qr");
  if (qr)
    QRCode.toDataURL(invite, { width: 240, margin: 2 })
      .then((url) => (qr.src = url))
      .catch(() => (qr.hidden = true));
}
async function prepare(front = false) {
  if (!r) return;
  cam?.shutdown();
  modelReady = false;
  const local = (cam = new Camera(video, Math.max(2, r.capacity - 1)));
  show("loading");
  sheet(
    panel,
    "ON-DEVICE VISION",
    "Calibrating…",
    "<p>Allow camera access. The first load downloads the detector and may take a moment.</p>" +
      privacy,
  );
  try {
    await Promise.all([local.open(front), local.load(), loadWeapon()]);
    if (cam !== local) return;
    modelReady = true;
    show("preview");
    video.style.filter = "none";
    video.style.setProperty("--zoom", 1);
    video.play().catch(() => {});
    updatePreview();
  } catch (e) {
    if (cam !== local) return;
    local.shutdown();
    cam = null;
    sheet(
      panel,
      "CAMERA",
      "Camera offline",
      '<p id="problem"></p>' +
        action("camera", "Retry", "refresh-cw") +
        action("goRange", "Try firing range", "target", false),
    );
    $("problem").textContent = e.message;
  }
}
function updatePreview() {
  const p = r.players[seat],
    waiting = r.players.length < r.capacity;
  panel.innerHTML =
    '<section class="sheet"><div class="label" id="previewStatus">Tracking</div><p>' +
    (waiting
      ? "Share code <strong>" + r.code + "</strong> with your friend."
      : p.ready
        ? "Waiting for everyone to get ready."
        : r.capacity > 2
          ? "Tap each highlighted torso during play to match its name."
          : "Frame your partner’s shoulders and waist.") +
    "</p>" +
    (p.ready ? "" : action("ready", "Ready", "crosshair")) +
    '<div class="extras">' +
    (p.ready
      ? ""
      : '<button data-act="switch">' +
        icon("switch-camera") +
        " Flip</button>") +
    (waiting ? '<button data-act="copy">Copy invite</button>' : "") +
    '<button data-act="back">Leave</button></div></section>';
  panel.hidden = false;
  refresh();
}
function decisionExample() {
  const block = r?.audit.block;
  if (!block || !block.shot || !block.guard) return "";
  const who = block.seat === seat ? "YOUR SHOT" : "RIVAL SHOT";
  return (
    '<div class="ruling"><div class="label">' +
    who +
    " · " +
    ((block.at - r.start) * 0.001).toFixed(2) +
    's</div><div class="line"><span>FIRE</span><b>ALLOW</b></div><div class="line"><span>HIT</span><b class="denied">DENY</b></div><p>The shot used one round. ' +
    (block.shield ? "Thermal pulse" : "Respawn protection") +
    " blocked the hit, so health stayed the same.</p></div>"
  );
}
function results() {
  cam?.stream?.getVideoTracks().forEach((track) => (track.enabled = false));
  firing = false;
  finished = true;
  wind(0);
  lastWind = -1;
  show("summary");
  keepAwake?.release();
  const p = r.players[seat],
    other = r.players
      .filter((_, i) => i !== seat)
      .sort((a, b) => b.score - a.score)[0],
    duel = !!other;
  const title = duel
    ? p.score === other.score
      ? "Draw"
      : p.score > other.score
        ? "Victory"
        : "Defeat"
    : "Drill complete";
  const accuracy = p.shots ? Math.round((100 * p.hits) / p.shots) : 0;
  const tally =
    r.capacity > 2 ? p.score : duel ? p.score + " : " + other.score : p.score;
  const stats = [
    ["" + tally, duel ? "SCORE" : "HITS"],
    [accuracy + "%", "ACCURACY"],
    [duel ? p.blocks : p.shots, duel ? "BLOCKS" : "SHOTS"],
  ];
  const out =
    duel && p.killer != null && p.immune > r.end
      ? "<p>" + p.name + " · Eliminated by " + r.players[p.killer].name + "</p>"
      : "";
  let html =
    out +
    (duel
      ? "<p>" +
        [...r.players]
          .sort((a, b) => b.score - a.score)
          .map((q) => q.name + " " + q.score)
          .join(" · ") +
        "</p>"
      : "") +
    '<div class="stats">' +
    stats
      .map(
        ([v, l]) =>
          "<div><strong>" + v + "</strong><small>" + l + "</small></div>",
      )
      .join("") +
    "</div>";
  html +=
    "<details><summary>AWS Cedar · " +
    (r.audit.allow + r.audit.deny) +
    " decisions</summary><p>" +
    engine +
    " evaluated room access, firing, hits and protection on the match server. " +
    r.audit.allow +
    " allowed, " +
    r.audit.deny +
    " denied.</p>" +
    decisionExample() +
    r.audit.recent
      .map(
        (a) =>
          '<div class="line"><span>' +
          (a.seat === seat ? "YOU" : (r.players[a.seat]?.name ?? "GUEST")) +
          " / " +
          a.action.toUpperCase() +
          '</span><b class="' +
          (a.decision === "deny" ? "denied" : "") +
          '">' +
          a.decision.toUpperCase() +
          "</b></div>",
      )
      .join("") +
    "</details>";
  html += p.again
    ? "<p>Waiting for your rival…</p>"
    : action(
        "again",
        other?.again ? "Accept rematch" : duel ? "Rematch" : "Play again",
        "refresh-cw",
      );
  html += '<button class="plain" data-act="back">Main menu</button>';
  sheet(
    panel,
    "ROUND " + r.round + " / " + (duel ? "CAMERA DUEL" : "TRAINING"),
    title,
    html,
  );
}
function updateConnection() {
  if (practiceOnly)
    menu.querySelector(".tagline").textContent =
      "Practice preview · Multiplayer unavailable";
  $("arenaLabel").innerHTML = onlinePlay()
    ? "Global arena"
    : "Local arena<small>Offline · Bot practice</small>";
  $("royalePlay").hidden = !onlinePlay();
  for (const k of ["host", "join", "range", "solo"]) {
    const b = menu.querySelector('[data-act="' + k + '"]');
    b.disabled = !onlinePlay();
  }
}
for (const e of ["online", "offline"])
  window.addEventListener(e, updateConnection);
updateConnection();
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  window.isSecureContext
) {
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => {}),
  );
}
function help() {
  dialog(
    "Field manual",
    "<p><strong>Solo AR.</strong> Stay in place, turn or swipe to aim and hold fire. An orange warning means a bot is about to shoot. Tap the scan icon to face a bot. Clear each wave to regain health.</p><p><strong>AR Royale.</strong> Host or join a private room with up to 50 phones. Choose a team if enabled. Allow camera and approximate position sharing. Stay still, turn or swipe to aim at named virtual opponents and hold Fire. Tap the map to see everyone and select a player. Dots are approximate. The camera never identifies people in this mode. Last player or team alive wins.</p><p><strong>Global arena.</strong> Move with the stick and swipe to look. Hold fire and drag to aim. Reach 12 eliminations or lead at the bell. Bots fill empty slots. Pulse reveals rivals on radar. Stay close to the orange relay to recharge faster.</p><p><strong>01 &nbsp; Pair up.</strong> Create a duel and share the code. Use 2–4 phones with consenting friends in a clear private space. Choose the room size under Player ID. Stand still and face each other. With three or four players, tap each highlighted torso to set its name before firing.</p><p><strong>02 &nbsp; Aim at the torso.</strong> Turn your phone to aim. Hold fire when the reticle turns orange. Tap Aim to zoom. Six hits eliminate a rival. First to three eliminations or the lead at 90 seconds wins.</p><p><strong>03 &nbsp; Time your pulse.</strong> Each whiteout dims visibility. Pulse clears the storm, highlights the torso for 4.7 seconds and blocks incoming hits for 1.25 seconds. Recharges in 14 seconds.</p><p>Desktop &nbsp; WASD / move · Arrows / look · Space / fire · E / aim · R / reload · Q / pulse · Esc / menu</p>" +
      action("dismiss", "Understood", "shield-check"),
  );
}
function credits() {
  dialog(
    "Team Heisenet",
    '<p><strong>Monish R &nbsp; / &nbsp; Jenin John S</strong></p><p>Whiteout · Winter Hacks 2026<br>Bharat Builds Tour</p><p>Built with AWS Cedar for match permissions, MediaPipe for local body tracking and Three.js for weapon rendering. AI assistance from OpenAI Codex and ImageGen.</p><p><a href="https://github.com/Jenin-John3/AWSxWinterHacks_Game_Project" target="_blank" rel="noopener">Source &amp; credits ↗</a> · <a href="/licenses.txt" target="_blank" rel="noopener">Licenses</a></p>',
    "WHITEOUT / CREDITS",
  );
}
function settings() {
  const rows = [
    ["left", "Left-handed fire"],
    ["low", "Battery saver"],
    ["quiet", "Reduce motion and flashes"],
    ...(navigator.vibrate ? [["haptic", "Vibration"]] : []),
  ]
    .map(
      ([key, name]) =>
        '<label class="setting">' +
        name +
        '<input type="checkbox" data-pref="' +
        key +
        '" ' +
        (prefs[key] ? "checked" : "") +
        "></label>",
    )
    .join("");
  const sens = [65, 85, 100, 120, 145]
    .map(
      (n) =>
        "<option " +
        (prefs.sensitivity === n ? "selected" : "") +
        ' value="' +
        n +
        '">' +
        n +
        "%</option>",
    )
    .join("");
  const active = screen === "playing" || arena;
  dialog(
    "Settings",
    (active ? "" : profileForm()) +
      '<label class="setting">Arena sensitivity<select data-pref="sensitivity">' +
      sens +
      "</select></label>" +
      rows +
      '<p class="preferenceNote">Saved on this device. Battery saver lowers the 3D resolution.</p>' +
      (!active
        ? action(
            "fullscreen",
            document.fullscreenElement ? "Exit full screen" : "Full screen",
            "maximize",
            false,
          )
        : "") +
      action(active ? "exit" : "dismiss", "Done", "check"),
    "HEISENET / CONTROLS",
  );
}
overlay.addEventListener("change", (e) => {
  const box = e.target,
    key = box.dataset.pref;
  if (!key || !Object.hasOwn(prefs, key)) return;
  prefs[key] = key === "sensitivity" ? Number(box.value) : box.checked;
  remember();
  sound("tap");
  if (key === "haptic") buzz("down");
});
function gameMenu() {
  dialog(
    "In match",
    (arena
      ? arena.status()
      : decisionExample()
        ? "<details><summary>AWS Cedar · blocked shot</summary>" +
          decisionExample() +
          "</details>"
        : "") +
      "<p>The match clock keeps running.</p>" +
      action("dismiss", "Return", "arrow-right") +
      action(
        "sound",
        muted ? "Enable sound" : "Mute sound",
        muted ? "volume-x" : "volume-2",
        false,
      ) +
      action("settings", "Settings", "settings", false) +
      action("back", "Leave match", "log-out", false),
  );
}
function toggleSound() {
  muted = !muted;
  prefs.muted = muted;
  remember();
  setMuted(muted);
  const btn = document.querySelector(".tools [data-act=sound]");
  btn.setAttribute("aria-label", muted ? "Enable audio" : "Mute audio");
  btn.innerHTML = icon(muted ? "volume-x" : "volume-2");
  refresh();
  if (screen === "playing" || arena) gameMenu();
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
      if (matchMedia("(pointer:coarse)").matches) {
        try {
          await window.screen.orientation?.lock?.("landscape");
        } catch {}
      }
    } else toast("Use Add to Home Screen for a full-screen view.");
  } catch {
    toast("Full screen is unavailable in this browser.");
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(invite);
    toast("Invite link copied");
  } catch {
    toast("Share code " + r.code);
  }
}
async function playGround(invite = "") {
  if (!onlinePlay()) return toast("AR Royale requires a match connection.");
  const key = ++launch;
  show("ground");
  try {
    const { royale } = await import("./royale.js");
    if (launch !== key) return;
    ground = royale({ invite, home, loadWeapon, wake, profileLabel });
  } catch (e) {
    if (key === launch) {
      console.warn(e);
      home();
      toast("Unable to load AR Royale. Check your connection.");
    }
  }
}
function profileForm() {
  return (
    '<label class="setting">Username<input id="alias" maxlength="12" placeholder="Auto" value="' +
    prefs.name +
    '"></label><label class="setting">Camera duel size<select id="party">' +
    [2, 3, 4]
      .map(
        (n) =>
          "<option " +
          (prefs.size === n ? "selected" : "") +
          ' value="' +
          n +
          '">' +
          n +
          " players</option>",
      )
      .join("") +
    "</select></label><p>Use a nickname. Other players can see it. Each player needs a phone. Stay still with friends in a clear private space.</p>"
  );
}
function profileLabel() {
  $("profileName").textContent = prefs.name || "Player";
}
profileLabel();
overlay.addEventListener("input", (e) => {
  if (e.target.id === "alias") prefs.name = cleanName(e.target.value);
  else if (e.target.id === "party") prefs.size = Number(e.target.value);
  else return;
  remember();
  profileLabel();
});
const acts = {
  profile: () =>
    dialog(
      "Player",
      profileForm() + action("dismiss", "Save", "check"),
      "WHITEOUT / ID",
    ),
  survival: async () => {
    const key = ++launch;
    show("ground");
    try {
      const { survival } = await import("./survival.js");
      if (key === launch) ground = survival({ home, wake, loadWeapon });
    } catch (e) {
      if (key === launch) {
        console.warn(e);
        home();
        toast("Solo AR could not load. Refresh and try again.");
      }
    }
  },
  royale: () => playGround(),
  arena: () => playArena(!onlinePlay()),
  practice: () => playArena(true),
  loadout,
  ...Object.fromEntries(
    GUNS.map((_, i) => [
      "select" + i,
      () => {
        gun = i;
        try {
          localStorage.setItem("whiteout-gun", String(gun));
        } catch {}
        loadout();
      },
    ]),
  ),
  host: () => connect({ action: "create", mode: "duel" }),
  join: () => joinForm(),
  solo: () => connect({ action: "create", mode: "solo" }),
  range: () => connect({ action: "create", mode: "range" }),
  goRange: () => {
    home();
    acts.range();
  },
  back: home,
  camera: () => prepare(),
  switch: () => prepare(!cam.front),
  ready: () => {
    if (
      r.mode === "range" ||
      (modelReady && Number.isFinite(cam.at) && !cam.failure)
    ) {
      wake();
      link.send({ action: "ready" });
    }
  },
  again: () => link?.send({ action: "rematch" }),
  help,
  credits,
  copy,
  dismiss: () => (overlay.hidden = true),
  exit: gameMenu,
  sound: toggleSound,
  fullscreen,
  settings,
};
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn || btn.disabled) return;
  unlock();
  sound("tap");
  acts[btn.dataset.act]?.();
});
function canPlay() {
  if (
    screen !== "playing" ||
    !overlay.hidden ||
    !connected ||
    !online ||
    document.hidden
  )
    return false;
  const now = link.now();
  return phase(r, now) === "live" && r.players[seat].immune <= now;
}
function fire(t) {
  if (t < repeatAt || !canPlay()) return;
  const p = r.players[seat],
    now = link.now();
  if (now < p.reloadAt || !loaded(p, now) || now < p.next - 18) return;
  if (cam && ((r.capacity <= 2 && field.targets.length > 1) || cam.failure))
    return;
  if (
    !link.send({
      action: "fire",
      ...(r.capacity > 2 ? { target: field.target } : {}),
      hit: field.lock && (!cam || cam.fresh(t)),
    })
  )
    return;
  field.sent = t;
  field.recoil = Math.min(1.6, field.recoil + 1);
  repeatAt = t + 142;
  sound("shot");
  buzz();
}
function press(id) {
  if (!canPlay()) return;
  unlock();
  if (id === "fire") {
    firing = true;
    fire(performance.now());
  }
  if (id === "ads") field.aim = !field.aim;
  if (id === "reload" || id === "pulse") link.send({ action: id });
}
for (const id of ["fire", "ads", "reload", "pulse"]) {
  const el = $(id);
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    press(id);
  });
  if (id === "fire")
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      el.addEventListener(type, () => (firing = false));
}
function point(e) {
  if (r?.mode !== "range" || e.target.closest("button")) return;
  field.pointer = {
    x: (e.clientX - app.getBoundingClientRect().left) / app.clientWidth,
    y: (e.clientY - app.getBoundingClientRect().top) / app.clientHeight,
  };
}
hud.addEventListener("pointermove", point);
hud.addEventListener("pointerdown", (e) => {
  if (r?.capacity > 2 && !e.target.closest("button") && canPlay()) {
    const box = hud.getBoundingClientRect();
    field.tracker.assign(e.clientX - box.left, e.clientY - box.top);
  }
});
hud.addEventListener("pointerdown", (e) => {
  if (e.target.closest("button") || r?.mode !== "range") return;
  point(e);
  hud.setPointerCapture(e.pointerId);
  firing = true;
  tapPending = true;
});
for (const type of ["pointerup", "pointercancel"])
  hud.addEventListener(type, (e) => {
    if (!e.target.closest("button")) firing = false;
  });
document.addEventListener("contextmenu", (e) => {
  if (screen === "playing" || arena || ground) e.preventDefault();
});
window.addEventListener("blur", () => (firing = false));
document.addEventListener("visibilitychange", () => {
  firing = false;
  if (arena && !document.hidden) wake();
  if (["preview", "playing"].includes(screen))
    cam?.stream
      ?.getVideoTracks()
      .forEach((track) => (track.enabled = !document.hidden));
  if (!document.hidden && ["preview", "playing"].includes(screen)) {
    if (cam) video.play().catch(() => {});
    wake();
    link.ping();
  }
});
window.addEventListener("pagehide", () => {
  if (arena || ground) home();
  cam?.shutdown();
  link?.close();
});
window.addEventListener("keydown", (e) => {
  if (e.repeat || e.target.tagName === "INPUT") return;
  if (e.code === "Escape") {
    if (ground) return ground.escape();
    if (!overlay.hidden) overlay.hidden = true;
    else if (screen === "playing" || arena) gameMenu();
    else if (screen !== "home") home();
    return;
  }
  const id = { Space: "fire", KeyE: "ads", KeyR: "reload", KeyQ: "pulse" }[
    e.code
  ];
  if (id && screen === "playing") {
    e.preventDefault();
    press(id);
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") firing = false;
});

function preview(w, h, t) {
  const c = context(fx, w, h);
  cam.sample(t);
  const poses = cam.fresh(t)
    ? project(
        cam.poses,
        video.videoWidth,
        video.videoHeight,
        w,
        h,
        1,
        cam.mirror,
      )
    : [];
  if (
    poses.length === 1 &&
    (prefs.low || !paintBody(c, cam, w, h, 1, poses[0]))
  )
    tintPose(c, poses[0]);
  const lock = onTarget(poses, w / 2, h / 2);
  const info = $("previewStatus");
  const ready = panel.querySelector("[data-act=ready]");
  if (ready) ready.disabled = !Number.isFinite(cam.at) || !!cam.failure;
  if (video.paused) video.play().catch(() => {});
  info.textContent =
    cam.failure ||
    (!Number.isFinite(cam.at)
      ? "Starting tracker…"
      : poses.length > 1
        ? "Multiple people"
        : lock
          ? "Target locked"
          : poses.length
            ? "Center the torso"
            : "Looking for player");
  info.style.color = lock ? "#8df9ce" : "#ff8745";
  c.save();
  c.strokeStyle = lock ? "#8df9ce" : "white";
  c.lineWidth = 2;
  c.shadowBlur = 5;
  c.shadowColor = "black";
  c.beginPath();
  c.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = c.strokeStyle;
  c.fillRect(w / 2 - 2, h / 2 - 2, 4, 4);
  if (poses.length === 1) {
    const { cx, top, bottom, radius } = poses[0];
    c.setLineDash([9, 6]);
    c.strokeRect(cx - radius, top, 2 * radius, bottom - top);
  }
  c.restore();
}
function updateHud(now, p) {
  const seconds = Math.max(
    0,
    Math.ceil((r.end - Math.max(r.start, now)) / 1000),
  );
  const clock =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  const other = r.players
    .filter((_, i) => i !== seat)
    .sort((a, b) => b.score - a.score)[0];
  const score =
    "<span>" +
    p.score +
    "</span><b>" +
    clock +
    "</b><span>" +
    (r.capacity > 2 ? "KILLS" : other ? other.score : "PTS") +
    "</span>";
  const hp = p.immune > now ? 0 : p.hp,
    ammo = loaded(p, now);
  const cool = Math.ceil((p.chargedAt - now) / 1000),
    pulse = p.thermalEnd > now ? "Active" : cool > 0 ? cool + "s" : "";
  const stamp = [
    score,
    hp,
    ammo,
    pulse,
    field.aim,
    link.delay,
    connected,
    online,
    p.reloadAt > now,
  ].join("/");
  if (lastHud === stamp) return;
  lastHud = stamp;
  $("score").innerHTML = score;
  $("health").textContent = other ? "+ " + hp : "HIT " + p.hits;
  $("health").style.setProperty("--hp", hp + "%");
  $("ammo").innerHTML = ammo + " <small>/ " + R.clip + "</small>";
  $("ammo").style.color = ammo <= 5 ? "#ff834c" : "white";
  $("pulse").querySelector("span").textContent = pulse;
  $("pulse").classList.toggle("on", p.thermalEnd > now);
  $("ads").classList.toggle("on", field.aim);
  $("reload").classList.toggle("on", p.reloadAt > now);
  $("link").querySelector("span").textContent = !connected
    ? "OFFLINE"
    : !online
      ? "WAIT"
      : link.delay + " ms";
}
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden || screen === "arena" || screen === "ground") return;
  const w = app.clientWidth,
    h = app.clientHeight,
    dt = Math.min(70, t - lastTime);
  if (!w || !h) return;
  if (screen === "playing") {
    const now = link.now(),
      p = r.players[seat];
    if (now >= r.end) {
      results();
      return;
    }
    const intensity = field.draw({
      w,
      h,
      t,
      dt,
      now,
      r,
      p,
      cam,
      seat,
      drawWeapon: weaponDraw,
    });
    if (firing || tapPending) fire(t);
    tapPending = false;
    updateHud(now, p);
    const gust = Math.round(intensity * 10);
    if (lastWind !== gust) {
      wind(0.15 + gust * 0.085);
      lastWind = gust;
    }
  } else if (screen === "preview") preview(w, h, t);
  else {
    if (dt < 32) return;
    const c = context(fx, w, h);
    if (!prefs.quiet && !matchMedia("(prefers-reduced-motion:reduce)").matches)
      snowfall(c, w, h, t, 0, true);
  }
  lastTime = t;
}
if (prefs.muted) toggleSound();
refresh();
const code = location.hash.split("#join=")[1];
if (validCode(code) && !practiceOnly) joinForm(code);
const fieldCode = location.hash.slice(7);
if (/^#field=[A-HJ-NP-Z2-9]{8}$/.test(location.hash) && onlinePlay())
  playGround(fieldCode);
requestAnimationFrame(frame);
