import {
  createIcons,
  X,
  UserRound,
  UsersRound,
  LogIn,
  Copy,
  Camera,
  Play,
  Check,
  Menu,
  RotateCw,
  Waves,
  LogOut,
  Trophy,
  ChevronLeft,
  MountainSnow,
  Flame,
  Skull,
  ShieldCheck,
} from "lucide";
import QRCode from "qrcode";
import { smoothHeading, weaponMotion } from "./motion.js";
import { prefs, remember, buzz } from "./preferences.js";
import { cleanName } from "./identity.js";
import { socketFor } from "./endpoint.js";
import {
  fix,
  delta,
  orientation,
  unpackTargets,
  sighted,
  ACCURACY,
  LIMIT,
} from "./ground.js";
import { createView } from "./ground-view.js";
import { sound, wind } from "./audio.js";
import { weather, rules } from "./rules.js";
import "./royale.css";

const $ = (id) => document.getElementById(id);
const teams = ["Glacier", "Ember"];
const codeChars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (v) => codeChars[v % 32],
  ).join("");
const clampPitch = (n) => Math.max(-32, Math.min(32, n));
const form = (invite) => `
<section class="gCard" id="gSetup">
<div class="gHead"><img src="/mark.svg" alt=""><h2>AR Royale</h2><button data-g="leave" aria-label="Back"><i data-lucide="x"></i></button></div>
<p class="gRules">2–50 players · One life · Aim at virtual targets</p>
<label class="gName"><i data-lucide="user-round"></i> Username<input id="gName" maxlength="12" autocomplete="off" placeholder="Auto" value="${prefs.name}"></label>
<div class="gRow"><button data-g="create" class="${invite ? "" : "gHot"}"><i data-lucide="user-round"></i>Host solo</button><button data-g="teams"><i data-lucide="users-round"></i>Host teams</button></div>
<div class="gRow"><input id="gCode" maxlength="8" aria-label="Room code" placeholder="8-char code" autocapitalize="characters" autocomplete="off" value="${invite}"><button data-g="join" class="${invite ? "gHot" : ""}"><i data-lucide="log-in"></i>Join room</button></div>
<small><i data-lucide="shield-check"></i> Private room · Camera and location required</small>
</section>`;
const lobby = `
<section class="gCard" id="gRoom" hidden>
<div class="gHead"><img src="/mark.svg" alt=""> <span id="gMode"></span><button data-g="leave" aria-label="Leave lobby"><i data-lucide="x"></i></button></div>
<div class="gCols"><div>
<div class="gShare"><div><small>ROOM CODE</small><b id="gKey"></b><button data-g="copy"><i data-lucide="copy"></i>Copy invite</button></div><img id="gQR" alt="Join room QR"></div>
<div class="gRow" id="gTeams" hidden><button data-g="glacier"><i data-lucide="mountain-snow"></i>Glacier</button><button data-g="ember"><i data-lucide="flame"></i>Ember</button></div>
<small id="gCount"></small>
<div class="gRoster" id="gRoster"></div>
</div><div class="gPrep">
<strong id="gYou"></strong>
<p>Stay still in a clear space. Video stays on your phone. Rounded GPS goes to the server until you leave or are out. Players see approximate positions during play.</p>
<button data-g="enable" class="gHot" id="gEnable"><i data-lucide="camera"></i>Enable camera &amp; location</button>
<small id="gStatus" role="status">Use HTTPS outdoors with a clear view of the sky.</small>
<div class="gRow"><button data-g="ready" id="gReady" disabled><i data-lucide="check"></i>Ready</button><button data-g="start" id="gStart" class="gHot" disabled><i data-lucide="play"></i>Start match</button></div>
</div></div></section>`;
const hudMarkup = `
<section id="gHud" hidden>
<button id="gMap" data-g="map" aria-label="Show field map"><canvas id="gRadar"></canvas><span id="gHeading"></span></button>
<aside id="gMapPanel"><h3>Field map</h3><small>Approximate GPS · Select a player</small><div id="gMapList"></div><button data-g="map"><i data-lucide="chevron-left"></i>Back to match</button></aside>
<div id="gScore"><div><i data-lucide="users-round"></i><strong id="gAlive"></strong><i data-lucide="skull"></i><strong id="gKills"></strong></div><span id="gIdentity"></span></div>
<button id="gExit" data-g="pause" aria-label="Match menu"><i data-lucide="menu"></i></button>
<div id="gFeed" hidden></div>
<button class="pad" data-g="pulse" id="gPulse" aria-label="Thermal pulse"><i data-lucide="waves"></i><span id="gPulseText"></span></button>
<button class="pad" data-g="reload" id="gReload" aria-label="Reload"><i data-lucide="rotate-cw"></i></button>
<button id="gFire" aria-label="Hold to fire"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3"><circle cx="24" cy="24" r="15"/><path d="M24 2v13m0 18v13M2 24h13m18 0h13"/></svg></button>
<div id="gVitals"><strong id="gHealth"></strong><span id="gAmmo"></span></div>
</section>
<section class="gCard" id="gBoard" hidden>
<div class="gHead"><img src="/mark.svg" alt=""><span id="gTitle"></span><button data-g="close" aria-label="Close"><i data-lucide="x"></i></button></div>
<div class="gOutcome"><i data-lucide="trophy"></i><i data-lucide="skull"></i><h2 id="gResult"></h2></div><p id="gDetail"></p>
<div class="gRoster" id="gRanks"></div>
<div class="gRow"><button id="gReturn" data-g="close" class="gHot">Return</button><button data-g="leave"><i data-lucide="log-out"></i>Leave match</button></div>
</section>
<div id="gMessage" hidden role="status"></div>`;

export function royale({ invite = "", home, loadWeapon, wake, profileLabel }) {
  const root = $("ground"),
    video = $("camera"),
    abort = new AbortController();
  const on = (el, type, fn) =>
    el.addEventListener(type, fn, { signal: abort.signal });
  root.innerHTML = form(invite) + lobby + hudMarkup;
  createIcons({
    root,
    icons: {
      X,
      UserRound,
      UsersRound,
      LogIn,
      Copy,
      Camera,
      Play,
      Check,
      Menu,
      RotateCw,
      Waves,
      LogOut,
      Trophy,
      ChevronLeft,
      MountainSnow,
      Flame,
      Skull,
      ShieldCheck,
    },
  });
  root.hidden = false;
  const draw = createView(root);
  const v = {
    yaw: 0,
    pitch: 0,
    now: 0,
    marks: [],
    byId: new Map(),
    ammo: 24,
    reloadAt: 0,
    charge: 0,
    heat: 0,
    shotAt: -10000,
    impactAt: -10000,
    hurtAt: -10000,
    killAt: -10000,
    entered: 0,
    absolute: false,
  };
  let socket,
    command,
    token,
    id,
    seq = 0,
    code,
    game,
    me,
    weapon,
    stream,
    closed = false,
    live = false,
    stopped = false;
  const sway = weaponMotion();
  let filteredYaw,
    filteredPitch,
    nextFrame = 0;
  let lastFrame = 0,
    frame,
    linkAt = 0,
    offset = 0,
    disconnected = 0,
    retry,
    watch,
    refresh,
    heartbeat,
    lastPos = 0;
  let gesture,
    trigger,
    previous = -500,
    heading = 0,
    elevation = 0,
    yawOffset = 0,
    pitchOffset = 0,
    sensor = 0;
  let inviteLink,
    feedTimer,
    messageTimer,
    locating = false,
    waiting = false;
  const send = (m) => {
    if (!closed && socket?.readyState === 1 && socket.bufferedAmount < 32768) {
      socket.send(JSON.stringify(m));
      return true;
    }
    return false;
  };
  function note(text, permanent = false) {
    clearTimeout(messageTimer);
    $("gMessage").hidden = false;
    $("gMessage").textContent = text;
    if (!permanent)
      messageTimer = setTimeout(() => ($("gMessage").hidden = true), 3600);
  }
  function showFeed(text) {
    clearTimeout(feedTimer);
    $("gFeed").textContent = text;
    $("gFeed").hidden = false;
    feedTimer = setTimeout(() => ($("gFeed").hidden = true), 2600);
  }
  function status(s) {
    $("gStatus").textContent = s;
  }
  function stopMedia() {
    stopped = true;
    trigger = gesture = null;
    if (watch != null) navigator.geolocation.clearWatch(watch);
    clearInterval(refresh);
    watch = null;
    stream?.getTracks().forEach((t) => t.stop());
    if (video.srcObject === stream) video.srcObject = null;
    stream = null;
    wind(0);
    cancelAnimationFrame(frame);
  }
  function fail(message) {
    if (closed) return;
    send({ action: "leave" });
    stopMedia();
    clearTimeout(retry);
    clearInterval(heartbeat);
    const old = socket;
    socket = null;
    old?.close();
    $("gSetup").hidden = true;
    $("gRoom").hidden = true;
    $("gHud").hidden = true;
    $("world").hidden = true;
    $("fx").hidden = true;
    $("gBoard").hidden = false;
    $("gTitle").textContent = "AR ROYALE";
    $("gResult").textContent = "Room closed";
    $("gRanks").replaceChildren();
    $("gDetail").textContent = message;
    $("gReturn").hidden = true;
    $("gBoard").querySelector("[data-g=close]").hidden = true;
    $("gMessage").hidden = true;
  }
  function roster(el, players, ranking) {
    const rows = players
      .map((q) => {
        const name = q.name + (q.id === id ? " · YOU" : "");
        const side = game.teams
          ? teams[q.team]
          : q.id === game.host
            ? "HOST"
            : "";
        const label = ranking
          ? (q.alive ? "Alive" : "Out") + " · " + q.kills + " K"
          : !q.online
            ? "Away"
            : q.ready
              ? "Ready"
              : q.accuracy != null
                ? "Located"
                : "Waiting";
        return (
          '<div class="' +
          (q.id === id ? "gMine" : "") +
          '"><b>' +
          name +
          "</b><span>" +
          side +
          "</span><span>" +
          label +
          "</span></div>"
        );
      })
      .join("");
    if (el._rows !== rows) {
      el._rows = rows;
      el.innerHTML = rows;
    }
  }
  function updateRoom() {
    const host = game.host === id,
      ready = game.players.filter((q) => q.online && q.ready).length;
    $("gYou").textContent =
      me.name +
      (host ? " · Host" : "") +
      (game.teams ? " / " + teams[me.team] : "");
    $("gCount").textContent =
      ready + " ready · " + game.players.length + " / " + LIMIT + " joined";
    $("gMode").textContent = "AR ROYALE / " + (game.teams ? "TEAMS" : "SOLO");
    $("gReady").disabled = me.ready || me.accuracy == null || !stream;
    $("gReady").classList.toggle("confirmed", me.ready);
    $("gStart").hidden = !host;
    const missingTeam =
      game.teams && new Set(game.players.map((p) => p.team)).size !== 2;
    $("gStart").disabled =
      ready < 2 || ready !== game.players.length || missingTeam;
    $("gTeams").hidden = !game.teams;
    for (const [n, button] of [...$("gTeams").children].entries())
      button.setAttribute("aria-pressed", String(me.team === n));
    if (me.accuracy != null && stream) {
      const next =
        game.players.length < 2
          ? "Invite another player"
          : missingTeam
            ? "Both teams need a player"
            : !me.ready
              ? "Tap Ready"
              : !host
                ? "Waiting for host"
                : ready < game.players.length
                  ? "Waiting for players"
                  : "Ready to start";
      status("GPS ±" + me.accuracy + " m · " + next);
    }
    roster($("gRoster"), game.players, false);
  }
  function mapList() {
    const rows = game.players
      .filter((q) => q.alive)
      .map((q) => {
        const self = q.id === id,
          ally = game.teams && me.team === q.team;
        const distance =
          q.x == null || me.x == null
            ? null
            : Math.hypot(q.x - me.x, q.y - me.y);
        const status =
          distance == null
            ? "No GPS"
            : self
              ? "You"
              : distance < 10
                ? "Near"
                : "~" + Math.round(distance) + " m";
        const side = self ? "self" : ally ? "ally" : "rival";
        return (
          '<button data-g="track" data-id="' +
          q.id +
          '" class="' +
          side +
          '" aria-pressed="' +
          (q.id === v.focus) +
          '" ' +
          (self || distance == null ? "disabled" : "") +
          "><b>" +
          q.name +
          "</b><span>" +
          status +
          "</span></button>"
        );
      })
      .join("");
    const list = $("gMapList");
    if (list._rows !== rows) {
      const top = list.scrollTop;
      list._rows = rows;
      list.innerHTML = rows;
      list.scrollTop = top;
    }
  }
  function showMap(open) {
    trigger = gesture = null;
    $("gHud").classList.toggle("expanded", open);
    $("gMap").setAttribute("aria-expanded", String(open));
    $("gMap").setAttribute(
      "aria-label",
      open ? "Return to game" : "Show field map",
    );
    if (open) mapList();
  }
  function board() {
    trigger = gesture = null;
    const final = game.finished || !me.alive;
    $("gBoard").hidden = false;
    $("gBoard").classList.toggle("final", final);
    showMap(false);
    $("gBoard").querySelector("[data-g=close]").hidden = final;
    $("gReturn").hidden = final;
    $("gTitle").textContent =
      me.name + " / " + me.kills + (me.kills === 1 ? " KILL" : " KILLS");
    const victor = game.teams
      ? teams[game.winner]
      : v.byId.get(game.winner)?.name;
    const won = game.winner === (game.teams ? me.team : me.id);
    $("gBoard").classList.toggle("won", won);
    $("gBoard").classList.toggle("out", !won && !me.alive);
    const end =
      game.winner == null ? "Draw" : won ? "Victory" : victor + " wins";
    $("gResult").textContent =
      !me.alive && !won ? "Eliminated" : game.finished ? end : "Field roster";
    const reason =
      me.killer != null
        ? "Eliminated by " + v.byId.get(me.killer)?.name
        : me.reason;
    $("gDetail").textContent =
      (!me.alive ? me.name + " · " + reason + ". " : "") +
      (game.finished
        ? victor
          ? "Winner · " + victor + ". "
          : "Match drawn. "
        : me.alive
          ? "The match is still running. "
          : game.players.filter((p) => p.alive).length + " still playing. ");
    roster(
      $("gRanks"),
      [...game.players].sort(
        (a, b) => Number(b.alive) - Number(a.alive) || b.kills - a.kills,
      ),
      true,
    );
  }
  function receive(state, layout) {
    game = state;
    v.byId = new Map(game.players.map((q) => [q.id, q]));
    me = v.byId.get(id);
    if (!me) return fail("Seat unavailable.");
    if (state.finished && !state.start)
      return fail("This lobby expired. Host a new room to play.");
    offset = state.now - Date.now();
    $("gSetup").hidden = true;
    if (!state.start && !state.finished) {
      updateRoom();
      $("gRoom").hidden = false;
      return;
    }
    $("gRoom").hidden = true;
    if (!me.alive || game.finished) {
      v.marks = [];
      v.focus = null;
      if (game.finished) clearInterval(heartbeat);
      if (!stopped) {
        if (!me.alive) buzz("hurt");
        stopMedia();
      }
      $("world").hidden = true;
      $("fx").hidden = true;
      $("gHud").hidden = true;
      $("gMessage").hidden = true;
      board();
      return;
    }
    if (!live) {
      if (!stream || stopped)
        return fail("Camera or location access ended. Rejoin the next match.");
      live = true;
      v.entered = performance.now();
      $("gHud").hidden = false;
      $("world").hidden = false;
      $("field").hidden = false;
      $("weapon").hidden = !weapon;
      frame = requestAnimationFrame(render);
    }
    v.marks = unpackTargets(layout, v.byId);
    if (!v.byId.get(v.focus)?.alive) v.focus = null;
    if ($("gHud").classList.contains("expanded")) mapList();
    const alive = state.players.filter((q) => q.alive).length;
    const score = $("gScore");
    const summary = alive + " alive, " + me.kills + " kills";
    if (score.title !== summary) {
      score.title = summary;
      score.setAttribute("aria-label", summary);
      $("gAlive").textContent = alive;
      $("gKills").textContent = me.kills;
      $("gIdentity").textContent = game.teams ? teams[me.team] : me.name;
    }
    for (const e of state.events) {
      const victim = v.byId.get(e.to);
      if (e.by === id) {
        v.killAt = performance.now();
        sound("down");
        buzz("down");
      }
      showFeed(
        (e.by != null ? v.byId.get(e.by).name + "  ›  " : "") +
          victim.name +
          (e.by == null ? " · OUT" : ""),
      );
    }
    if (!$("gBoard").hidden) board();
  }
  function open() {
    const ws = (socket = new WebSocket(socketFor("/ground/" + code)));
    linkAt = Date.now();
    ws.onopen = () => {
      if (ws === socket) send(token ? { action: "resume", token } : command);
    };
    ws.onmessage = ({ data }) => {
      if (ws !== socket || closed) return;
      linkAt = Date.now();
      const m = JSON.parse(data),
        t = performance.now();
      if (m.error) return fail(m.error);
      if (m.notice) {
        if (live) note(m.notice);
        else status(m.notice);
        return;
      }
      if (m.token) {
        token = m.token;
        id = m.id;
        seq = m.seq;
        v.ammo = m.ammo;
        v.reloadAt = m.reloadAt;
        v.heat = m.heat;
        v.charge = m.charge;
        disconnected = 0;
        $("gMessage").hidden = true;
        // Wait for the full roster before showing controls that require our seat.
        return;
      }
      if (m.state) return receive(m.state, m.layout);
      if (m.shot) {
        const shot = m.shot;
        v.ammo = shot.ammo;
        v.reloadAt = shot.reloadAt;
        // The local trigger already played the muzzle and recoil effects.
        if (shot.reloadAt) sound("reload");
        if (shot.kind !== "miss") {
          v.damage = shot.damage ?? rules.damage;
          v.impactAt = t;
          v.blocked = shot.kind === "block";
          sound("hit");
        }
      }
      if (m.hurt && me) {
        v.hurtAt = t;
        me.hp = m.hurt.hp;
        sound("incoming");
        buzz("hurt");
      }
      if (m.ability) {
        v.reloadAt = m.reloadAt;
        v.heat = m.heat;
        v.charge = m.charge;
        sound(m.ability);
      }
    };
    ws.onclose = () => {
      if (closed || ws !== socket || game?.finished) return;
      trigger = null;
      disconnected ||= Date.now();
      if (!token || Date.now() - disconnected > 20000)
        return fail("Connection lost. Return to the menu and join again.");
      note("Reconnecting to the field…", true);
      retry = setTimeout(open, 950);
    };
  }
  function connect(action, teams = false) {
    if (socket) return;
    code =
      action === "join" ? $("gCode").value.trim().toUpperCase() : newCode();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(code))
      return note("Enter the eight characters on the host’s phone.");
    prefs.name = cleanName($("gName").value);
    remember();
    profileLabel();
    command = { action, name: prefs.name, teams };
    inviteLink = location.origin + location.pathname + "#field=" + code;
    $("gKey").textContent = code;
    const qr = $("gQR");
    QRCode.toDataURL(inviteLink, { margin: 2, width: 256 })
      .then((url) => (qr.src = url))
      .catch(() => (qr.hidden = true));
    note("Connecting…", true);
    open();
    heartbeat = setInterval(() => {
      if (game?.finished) return;
      if (Date.now() - linkAt > 10000) socket?.close();
      else send({ action: "ping" });
    }, 3500);
  }
  function motion(e) {
    if (stopped || !stream || document.hidden) return;
    const data = orientation(e);
    if (!data || (v.absolute && !data.absolute)) return;
    if (!sensor || (!v.absolute && data.absolute)) {
      yawOffset = data.absolute ? 0 : -data.yaw;
      pitchOffset = -data.pitch;
      filteredYaw = undefined;
    }
    sensor = Date.now();
    heading = data.yaw;
    elevation = data.pitch;
    v.absolute = !!data.absolute;
  }
  on(window, "deviceorientationabsolute", motion);
  on(window, "deviceorientation", motion);
  function located({ coords, timestamp }) {
    if (
      document.hidden ||
      stopped ||
      closed ||
      !stream ||
      !socket ||
      Date.now() - timestamp > 12000 ||
      Date.now() - lastPos < 1100
    )
      return;
    const pos = fix(coords);
    if (pos.accuracy > ACCURACY) {
      status(
        "GPS ±" + pos.accuracy + " m · Need ±" + ACCURACY + " m or better.",
      );
      return;
    }
    if (send({ action: "position", ...pos })) lastPos = Date.now();
  }
  function gpsError(e) {
    if (closed || stopped) return;
    const message =
      e.code === 1
        ? "Allow location in site settings, then retry."
        : "Waiting for a GPS fix. Check location permissions.";
    status(message);
    if (live) note(message);
    if (e.code === 1) {
      if (live || me?.ready) return fail(message);
      stopMedia();
      $("gEnable").hidden = false;
      $("gEnable").disabled = false;
    }
  }
  async function enable() {
    if (locating || !me) return;
    if (
      !isSecureContext ||
      !navigator.geolocation ||
      !navigator.mediaDevices?.getUserMedia
    )
      return status("Use HTTPS in Safari or Chrome with location enabled.");
    locating = true;
    stopped = false;
    $("gEnable").disabled = true;
    status("Allow camera and location to ready up.");
    wake();
    try {
      window.DeviceOrientationEvent?.requestPermission?.(true).catch(() => {});
    } catch {}
    try {
      const local = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: prefs.low ? 854 : 1280 },
          height: { ideal: prefs.low ? 480 : 720 },
          frameRate: { ideal: prefs.low ? 18 : 30 },
        },
        audio: false,
      });
      if (closed || stopped) {
        local.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = local;
      const track = stream.getVideoTracks()[0];
      if (!track) throw Error("Camera missing");
      on(track, "ended", () => {
        if (!stopped && !closed && stream === local)
          fail("Camera access ended. Check permissions and join a new match.");
      });
      video.srcObject = stream;
      video.hidden = false;
      video.style.setProperty("--mirror", 1);
      video.style.setProperty("--zoom", 1);
      video.style.filter = "none";
      $("world").hidden = false;
      await video.play();
      if (closed || stopped) return;
      $("gEnable").hidden = true;
      status("Waiting for GPS…");
      const options = {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 12000,
      };
      watch = navigator.geolocation.watchPosition(located, gpsError, options);
      refresh = setInterval(() => {
        if (!document.hidden && Date.now() - lastPos > 5000 && !waiting) {
          waiting = true;
          navigator.geolocation.getCurrentPosition(
            (p) => {
              waiting = false;
              located(p);
            },
            (e) => {
              waiting = false;
              gpsError(e);
            },
            options,
          );
        }
      }, 3000);
      loadWeapon().then((draw) => {
        if (!closed) {
          weapon = draw;
          if (live && !stopped) $("weapon").hidden = !draw;
        }
      });
    } catch {
      if (closed) return;
      stopMedia();
      $("gEnable").hidden = false;
      $("gEnable").disabled = false;
      status("Camera unavailable. Check site permissions and retry.");
    } finally {
      locating = false;
    }
  }
  function fire(t) {
    if (
      !live ||
      stopped ||
      disconnected ||
      !me.alive ||
      me.x == null ||
      v.now < game.start ||
      v.now < v.reloadAt ||
      v.ammo <= 0 ||
      t - previous < 245 ||
      !$("gBoard").hidden ||
      $("gHud").classList.contains("expanded")
    )
      return;
    const { yaw, pitch } = v;
    const q = sighted(v.marks, yaw, pitch);
    if (send({ action: "fire", target: q?.id, yaw, pitch, seq: ++seq })) {
      previous = v.shotAt = t;
      sound("shot");
      buzz();
    }
  }
  function render(t) {
    if (closed || stopped) return;
    frame = requestAnimationFrame(render);
    if (document.hidden) return;
    const reading = !$("gBoard").hidden || hud.classList.contains("expanded");
    // Use display cadence for play. Carry fractional time in battery saver.
    v.reading = reading;
    const interval = reading ? 80 : prefs.low ? 1000 / 30 : 0;
    if (interval && t + 1 < nextFrame) return;
    nextFrame = (nextFrame > t - interval ? nextFrame : t) + interval;
    const dt = t - lastFrame;
    lastFrame = t;
    v.now = Date.now() + offset;
    if (filteredYaw === undefined || dt > 100) {
      filteredYaw = heading;
      filteredPitch = elevation;
    } else {
      filteredYaw = smoothHeading(filteredYaw, heading, dt);
      filteredPitch = smoothHeading(filteredPitch, elevation, dt);
    }
    v.yaw = delta(filteredYaw + yawOffset);
    v.pitch = clampPitch(filteredPitch + pitchOffset);
    v.sway = sway(v.yaw, v.pitch, dt);
    if (v.reloadAt && v.reloadAt <= v.now) {
      v.ammo = 24;
      v.reloadAt = 0;
    }
    if (trigger != null) fire(t);
    wind(0.1 + Math.round(weather(v.now - game.start).intensity * 10) * 0.065);
    draw(t, game, me, v, weapon);
  }
  on(root, "click", (e) => {
    const action = e.target.closest("[data-g]")?.dataset.g;
    switch (action) {
      case "leave":
        home();
        break;
      case "create":
        connect("create");
        break;
      case "teams":
        connect("create", true);
        break;
      case "join":
        connect("join");
        break;
      case "copy":
        if (!navigator.clipboard?.writeText) note("Room code · " + code);
        else
          navigator.clipboard
            .writeText(inviteLink)
            .then(() => {
              if (!closed) note("Invite copied");
            })
            .catch(() => {
              if (!closed) note(code);
            });
        break;
      case "enable":
        enable();
        break;
      case "glacier":
      case "ember":
        send({ action: "team", team: action === "glacier" ? 0 : 1 });
        break;
      case "pulse":
      case "reload":
      case "ready":
      case "start":
        if (!disconnected) send({ action });
        break;
      case "map":
        showMap(!hud.classList.contains("expanded"));
        break;
      case "track": {
        const selected = Number(e.target.closest("[data-id]").dataset.id);
        v.focus = v.focus === selected ? null : selected;
        mapList();
        break;
      }
      case "pause":
        board();
        break;
      case "close":
        if (me?.alive && !game?.finished && !stopped) $("gBoard").hidden = true;
        break;
    }
  });
  const hud = $("gHud");
  on(hud, "pointerdown", (e) => {
    if (e.target.closest("[data-g]") || hud.classList.contains("expanded"))
      return;
    e.preventDefault();
    hud.setPointerCapture(e.pointerId);
    if (e.target.closest("#gFire")) {
      trigger = e.pointerId;
      fire(performance.now());
    }
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  on(hud, "pointermove", (e) => {
    if (gesture?.id !== e.pointerId) return;
    const scale =
      (Math.min(hud.clientWidth / 74, hud.clientHeight / 40) * 100) /
      prefs.sensitivity;
    yawOffset = delta(yawOffset - (e.clientX - gesture.x) / scale);
    pitchOffset =
      clampPitch(elevation + pitchOffset + (e.clientY - gesture.y) / scale) -
      elevation;
    gesture.x = e.clientX;
    gesture.y = e.clientY;
  });
  for (const event of ["pointerup", "lostpointercapture", "pointercancel"])
    on(hud, event, (e) => {
      if (trigger === e.pointerId) trigger = null;
      if (gesture?.id === e.pointerId) gesture = null;
    });
  on(window, "blur", () => (trigger = gesture = null));
  on(document, "visibilitychange", () => {
    trigger = gesture = null;
    stream
      ?.getVideoTracks()
      .forEach((track) => (track.enabled = !document.hidden));
    if (!document.hidden && stream) {
      video.play().catch(() => {});
      wake();
    }
  });
  on(window, "keydown", (e) => {
    if (
      !live ||
      stopped ||
      disconnected ||
      !$("gBoard").hidden ||
      hud.classList.contains("expanded")
    )
      return;
    if (e.code === "Space") {
      e.preventDefault();
      trigger = "key";
      fire(performance.now());
    }
    if (e.code === "ArrowLeft") yawOffset -= 3;
    if (e.code === "ArrowRight") yawOffset += 3;
    if (e.code === "ArrowUp") pitchOffset += 2;
    if (e.code === "ArrowDown") pitchOffset -= 2;
    if (e.code === "KeyQ") send({ action: "pulse" });
    if (e.code === "KeyR") send({ action: "reload" });
  });
  on(window, "keyup", (e) => {
    if (e.code === "Space") trigger = null;
  });
  return {
    escape() {
      if (!live || stopped) home();
      else if (hud.classList.contains("expanded")) showMap(false);
      else if ($("gBoard").hidden) board();
      else $("gBoard").hidden = true;
    },
    stop() {
      send({ action: "leave" });
      closed = true;
      abort.abort();
      stopMedia();
      clearTimeout(feedTimer);
      clearTimeout(messageTimer);
      clearTimeout(retry);
      clearInterval(heartbeat);
      socket?.close();
      root.hidden = true;
      root.replaceChildren();
      $("fx").hidden = false;
    },
  };
}
