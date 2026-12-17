import { prefs } from "../preferences.js";
import { Arena } from "./simulation.js";
import { onlinePlay, socketFor } from "../endpoint.js";

// One room per outpost. Fill the first available room so strangers meet.
// Never move a live match between online and local simulations without notice.
export function openArena(gun, receive, notice, offline = false) {
  let socket,
    closed = false,
    watchdog,
    training,
    id = -1,
    seq = 0;
  let lastPacket = performance.now(),
    opened = false;
  let previous = "",
    lastSend = -1000;
  const initiallyLocal = offline || !onlinePlay();
  function practice(reason) {
    clearInterval(watchdog);
    const old = socket;
    socket = null;
    old?.close();
    if (closed) return;
    const now = Date.now();
    training = new Arena(now);
    id = training.join(now, gun, prefs.name);
    receive(training.snapshot(now), id, -1);
    if (reason) notice(reason + " Playing locally with bots.");
  }
  function connect(room) {
    if (room >= 8) return practice("All rooms are full.");
    const url = socketFor("/arena/" + room + "/" + gun);
    if (prefs.name) url.searchParams.set("name", prefs.name);
    const ws = (socket = new WebSocket(url));
    lastPacket = performance.now();
    ws.onmessage = ({ data }) => {
      if (closed || ws !== socket) return;
      const m = JSON.parse(data);
      lastPacket = performance.now();
      if (m.error === "full") return connect(room + 1);
      if (m.arena) {
        id = m.id;
        return;
      }
      if (m.players && id >= 0) {
        opened = true;
        receive(m, id, room);
      }
    };
    ws.onclose = () => {
      if (!closed && socket === ws)
        practice(opened ? "Connection lost." : "Server unavailable.");
    };
  }
  if (initiallyLocal) practice(offline ? "" : "You're offline.");
  else {
    connect(0);
    watchdog = setInterval(() => {
      if (!document.hidden && performance.now() - lastPacket > 6500)
        practice("The match server didn’t respond.");
    }, 1000);
  }
  return {
    send(input, t) {
      if (closed) return;
      const msg = JSON.stringify(input);
      // Re-send a held direction or trigger even if the last packet was identical.
      if (
        msg === previous &&
        t - lastSend < 280 &&
        !input.tap &&
        !input.reload &&
        !input.pulse
      )
        return;
      previous = msg;
      lastSend = t;
      const packet = { ...input, seq: ++seq };
      if (training) training.input(id, packet, Date.now());
      else if (socket?.readyState === 1 && socket.bufferedAmount < 65536)
        socket.send(JSON.stringify(packet));
    },
    step() {
      if (!training || closed) return;
      const now = Date.now();
      training.tick(now);
      receive(training.snapshot(now), id, -1);
    },
    close() {
      closed = true;
      clearInterval(watchdog);
      socket?.close();
      training = null;
    },
  };
}
