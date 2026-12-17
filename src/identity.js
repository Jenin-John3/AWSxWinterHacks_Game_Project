export const cleanName = (value) =>
  typeof value === "string"
    ? value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 12)
    : "";
export function callsign(value, fallback, others) {
  const name = cleanName(value) || fallback;
  const used = new Set(others.map((s) => s?.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) {
    const next = name.slice(0, 9) + "-" + i;
    if (!used.has(next.toLowerCase())) return next;
  }
}
