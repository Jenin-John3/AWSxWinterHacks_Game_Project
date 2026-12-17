import { gzipSync } from "node:zlib";
import { createServer } from "node:http";
import { acceptsClient, clientOrigins } from "./origins.js";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, extname } from "node:path";
import { randomBytes, randomInt } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { act, room, engine } from "./game.js";
import { GroundHost } from "./ground-host.js";
import { ArenaHost } from "./arena.js";
import { authorize } from "./game.js";
import { modes } from "../src/rules.js";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".task": "application/octet-stream",
  ".txt": "text/plain",
};
const root = fileURLToPath(new URL("../dist/", import.meta.url));
function files() {
  const assets = new Map();
  if (existsSync(root))
    for (const path of readdirSync(root, { recursive: true })) {
      const mime = types[extname(path)];
      if (mime) {
        const bytes = readFileSync(join(root, path));
        const packed = /\.(wasm|js|css|html|svg|task)$/.test(path)
          ? gzipSync(bytes, { level: 5 })
          : null;
        assets.set("/" + path.replaceAll("\\", "/"), [mime, bytes, packed]);
      }
    }
  return assets;
}
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode() {
  return Array.from(
    { length: 6 },
    () => alphabet[randomInt(alphabet.length)],
  ).join("");
}
function send(ws, obj) {
  if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 128000)
    ws.send(JSON.stringify(obj));
}
const fail = (ws, error) => send(ws, { error });

// Only compiled files are served. Rooms and reconnect credentials live in RAM.
export function createGameServer({
  grace = 25000,
  origins = process.env.WHITEOUT_CLIENT_ORIGINS,
} = {}) {
  const allowed = clientOrigins(origins);
  const rooms = new Map(),
    assets = files();
  const server = createServer((req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Permissions-Policy",
      "camera=(self), microphone=(), geolocation=(self)",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' wss: ws:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
    );
    const path = req.url.split("?")[0];
    if (path === "/health") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ game: "Whiteout", engine }));
    }
    const file = assets.get(path.endsWith("/") ? path + "index.html" : path);
    if (!file || !["HEAD", "GET"].includes(req.method)) {
      res.writeHead(404);
      return res.end();
    }
    const compressed =
      file[2] && /\bgzip\b/.test(req.headers["accept-encoding"] || "");
    const body = compressed ? file[2] : file[1];
    if (compressed) res.setHeader("Content-Encoding", "gzip");
    res.writeHead(200, {
      Vary: "Accept-Encoding",
      "Content-Type": file[0],
      "Cache-Control":
        path.startsWith("/assets/") || path.startsWith("/vision/")
          ? "public,max-age=86400"
          : "no-cache",
      "Content-Length": body.length,
    });
    res.end(body);
  });
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 512,
    perMessageDeflate: false,
  });
  const arenas = new Map(),
    grounds = new Map();
  server.on("upgrade", (req, socket, head) => {
    if (
      !/^\/(?:ground\/[A-HJ-NP-Z2-9]{8}|match(?:\?room=[A-Z2-9]{6})?|arena\/[0-7]\/[012](?:\?name=[a-zA-Z0-9_-]{1,12})?)$/.test(
        req.url,
      ) ||
      !acceptsClient(req.headers, allowed) ||
      wss.clients.size >= 128
    )
      return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (req.url.startsWith("/ground/")) {
        const code = req.url.slice(8);
        if (!grounds.has(code))
          grounds.set(
            code,
            new GroundHost(code, { room, engine, authorize }, () =>
              grounds.delete(code),
            ),
          );
        const host = grounds.get(code);
        ws.on("message", (data, binary) =>
          host.read(ws, binary ? null : data.toString()),
        );
        ws.on("close", () => host.remove(ws));
        ws.on("error", () => host.remove(ws));
        host.add(ws);
        return;
      }
      if (req.url.startsWith("/arena/")) {
        const address = new URL(req.url, "http://localhost");
        const [, , number, gun] = address.pathname.split("/");
        if (!arenas.has(number))
          arenas.set(number, new ArenaHost({ room, engine, authorize }));
        const host = arenas.get(number);
        ws.on("message", (data, binary) =>
          host.read(ws, binary ? null : data.toString()),
        );
        ws.on("close", () => host.remove(ws));
        ws.on("error", () => host.remove(ws));
        host.add(ws, Number(gun), address.searchParams.get("name"));
        return;
      }
      wss.emit("connection", ws);
    });
  });
  function broadcast(match, event) {
    const now = Date.now();
    const online = match.connections.map((c) => !!c.ws);
    match.connections.forEach(({ ws }, seat) =>
      send(ws, { seat, now, state: match.r, online, event, engine }),
    );
  }
  function expire(match) {
    rooms.delete(match.r.code);
    for (const { ws } of match.connections)
      if (ws) {
        fail(ws, "Room closed. Start a new match.");
        ws.close(1000);
      }
  }
  const timer = setInterval(() => {
    const now = Date.now();
    for (const ws of wss.clients) {
      if (now - ws.last > 32000) ws.terminate();
      else if (now - ws.last > 6000) ws.ping();
    }
    for (const m of rooms.values())
      if (
        now > m.expiry ||
        m.connections.some((c) => !c.ws && now - c.offline > grace)
      )
        expire(m);
  }, 2000);
  timer.unref();
  wss.on("connection", (ws) => {
    let match = null,
      seat = -1,
      budget = 30,
      last = Date.now();
    ws.last = last;
    ws.on("pong", () => (ws.last = Date.now()));
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      if (match?.connections[seat]?.ws !== ws) return;
      Object.assign(match.connections[seat], { ws: null, offline: Date.now() });
      broadcast(match, { action: "offline", seat });
    });
    ws.on("message", (raw, binary) => {
      const now = Date.now();
      budget = Math.min(30, budget + (now - last) * 0.018) - 1;
      last = now;
      if (binary || budget < 0) return ws.close(1008);
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return ws.close(1007);
      }
      if (typeof msg?.action !== "string") return ws.close(1008);
      ws.last = now;
      const { action, code, mode } = msg;
      if (action === "ping") return send(ws, { pong: msg.time, now });
      if (!match) {
        if (action === "create" && modes.includes(mode)) {
          if (rooms.size >= 64)
            return fail(ws, "Server full. Try again shortly.");
          let key = makeCode();
          while (rooms.has(key)) key = makeCode();
          match = {
            r: room(key, mode, msg),
            connections: [],
            expiry: now + 1800000,
          };
          rooms.set(key, match);
          seat = 0;
        } else if (action === "join" || action === "resume") {
          const m = rooms.get(code);
          if (!m) return fail(ws, "Room not found. Check all six characters.");
          if (action === "resume") {
            seat = m.connections.findIndex((c) => c.token === msg.token);
            if (seat < 0)
              return fail(ws, "Session expired. Create a new room.");
            m.connections[seat].ws?.close(1000);
            m.connections[seat].ws = ws;
          } else {
            seat = m.connections.length;
            if (!act(m.r, seat, "join", now, false, undefined, msg.name))
              return fail(ws, "That room is full or already playing.");
          }
          match = m;
        } else return fail(ws, "Choose a game mode.");
        if (action !== "resume")
          match.connections.push({
            ws,
            token: randomBytes(20).toString("hex"),
          });
        send(ws, { token: match.connections[seat].token, code: match.r.code });
        return broadcast(match, { action, seat });
      }
      if (match.connections[seat]?.ws !== ws) return;
      if (action === "leave") return expire(match);
      if (!["ready", "fire", "reload", "pulse", "rematch"].includes(action))
        return;
      if (match.connections.some((c) => !c.ws)) return;
      const event = act(
        match.r,
        seat,
        action,
        now,
        msg.hit === true,
        msg.target,
      );
      if (event) broadcast(match, event);
      else send(ws, { seat, now, state: match.r, rejected: action });
    });
  });
  server.on("close", () => {
    clearInterval(timer);
    for (const host of grounds.values()) host.stop();
    wss.close();
  });
  return server;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = Number(process.env.PORT || 4173),
    host = process.env.HOST || "127.0.0.1";
  createGameServer().listen(port, host, () =>
    console.log("Whiteout at http://" + host + ":" + port + " · " + engine),
  );
}
