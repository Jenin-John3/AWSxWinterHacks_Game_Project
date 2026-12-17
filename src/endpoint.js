// A local or all-in-one server uses the page origin. A separate web host
// sets the public HTTPS origin of the match server at build time.
// null means a static practice build. No socket should open in that build.
const endpoint = import.meta.env.WHITEOUT_SERVER;
export const practiceOnly = endpoint === null;
export function onlinePlay() {
  return !practiceOnly && navigator.onLine;
}
export function socketFor(path) {
  if (practiceOnly) throw Error("This build supports local practice only.");
  const url = new URL(path, endpoint || location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url;
}
