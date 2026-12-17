// Estimate server time from the shortest recent ping to avoid countdown drift.
export class Link {
  constructor(command, packet, status, error) {
    Object.assign(this, {
      command,
      packet,
      status,
      error,
      delay: 0,
      samples: [],
      offset: 0,
    });
    this.open();
    this.timer = setInterval(() => this.ping(), 3500);
  }
  now() {
    return Date.now() + this.offset;
  }
  send(data) {
    if (this.ws.readyState !== 1 || this.closed) return false;
    this.ws.send(JSON.stringify(data));
    return true;
  }
  ping() {
    this.send({ action: "ping", time: Date.now() });
  }
  open() {
    const url = new URL("/match", location.href);
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const code =
      this.command.code ||
      Array.from(
        crypto.getRandomValues(new Uint8Array(6)),
        (n) => alphabet[n % 32],
      ).join("");
    url.searchParams.set("room", code);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = (this.ws = new WebSocket(url));
    const timeout = setTimeout(() => {
      if (ws.readyState !== 1) ws.close();
    }, 9500);
    ws.onopen = () => {
      clearTimeout(timeout);
      this.send(this.command);
      this.ping();
    };
    ws.onmessage = (e) => {
      if (this.closed) return;
      const m = JSON.parse(e.data);
      if (m.error) {
        this.error(m.error);
        return;
      }
      if (m.token) {
        this.command = { action: "resume", code: m.code, token: m.token };
        this.retryAt = 0;
        this.status(true);
        return;
      }
      if (m.pong) {
        const delay = Date.now() - m.pong;
        this.samples.push({ delay, offset: m.now - m.pong - delay / 2 });
        if (this.samples.length > 6) this.samples.shift();
        const best = this.samples.reduce((a, b) => (a.delay < b.delay ? a : b));
        this.offset = best.offset;
        this.delay = delay;
        return;
      }
      if (m.state) {
        if (!this.samples.length) this.offset = m.now - Date.now();
        this.packet(m);
      }
    };
    ws.onclose = () => {
      clearTimeout(timeout);
      if (this.closed) return;
      if (
        !this.command.token ||
        (this.retryAt && Date.now() - this.retryAt > 18000)
      ) {
        this.error("Connection lost. Check your network and try again.");
        return;
      }
      this.status(false);
      this.retryAt ||= Date.now();
      this.retry = setTimeout(() => this.open(), 850);
    };
  }
  close() {
    this.send({ action: "leave" });
    this.closed = true;
    clearInterval(this.timer);
    clearTimeout(this.retry);
    this.ws.close();
  }
}
