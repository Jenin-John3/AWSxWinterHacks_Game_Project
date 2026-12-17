// Configuration values are origins only. Never embed keys, paths or query
// strings in a browser build. HTTP is reserved for local development.
export function origin(value, label = "Origin") {
  const bad = () =>
    new Error(
      label +
        " must be an HTTPS origin with no path, credentials, wildcard, query or fragment. HTTP is allowed only for loopback.",
    );
  if (
    typeof value !== "string" ||
    !/^https?:\/\/[^/\\?#@*\s]+\/?$/i.test(value)
  )
    throw bad();
  let u;
  try {
    u = new URL(value);
  } catch {
    throw bad();
  }
  if (
    u.protocol !== "https:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
  )
    throw bad();
  // Domain labels and valid bracketed IPv6 only. The same normalized value
  // can appear in HTML, XML, and a systemd Environment directive.
  if (
    !u.hostname.startsWith("[") &&
    (u.hostname.length > 253 ||
      !u.hostname
        .split(".")
        .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))
  )
    throw bad();
  return u.origin;
}

export function clientOrigins(csv = "") {
  const entries = csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set(entries.map((s) => origin(s, "WHITEOUT_CLIENT_ORIGINS")));
}

export function acceptsClient(headers, allowed) {
  const source = headers.origin;
  if (!source || !headers.host) return false;
  try {
    const url = new URL(source);
    if (!["https:", "http:"].includes(url.protocol) || source !== url.origin)
      return false;
    return url.host === headers.host.toLowerCase() || allowed.has(source);
  } catch {
    return false;
  }
}
