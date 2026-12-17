// Short transients are PCM so phone browsers can schedule them without encoder delay.
// All effects, including the gust loop, are mixed from CC0 recordings. See docs/audio.md.
const clips = {
  shot1: ["wav", 0.9],
  shot2: ["wav", 0.9],
  shot3: ["wav", 0.9],
  hit: ["wav", 0.48],
  reload: ["mp3", 0.88],
  pulse: ["mp3", 0.85],
  down: ["mp3", 0.82],
  incoming: ["wav", 0.67],
  tap: ["wav", 0.58],
  wind: ["mp3", 0.29],
  step1: ["wav", 0.31],
  step2: ["wav", 0.31],
  step3: ["wav", 0.31],
};
const bank = new Map();
let context, main, gust, gustLevel, loading;
let muted = false,
  intensity = 0,
  take = 0;

// Safe to call repeatedly from a user gesture. A muted tab or an unsupported
// decoder must never keep the game waiting for a camera or the other player.
export function unlock() {
  if (muted) return;
  try {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio({ latencyHint: "interactive" });
      main = context.createGain();
      main.gain.value = 0.85;
      const limit = context.createDynamicsCompressor();
      limit.threshold.value = -10;
      limit.knee.value = 7;
      limit.ratio.value = 6;
      limit.attack.value = 0.002;
      limit.release.value = 0.11;
      main.connect(limit).connect(context.destination);
      document.addEventListener("visibilitychange", updateVolume);
    }
    if (context.state !== "running") context.resume().catch(() => {});
    if (!loading && bank.size !== Object.keys(clips).length) {
      loading = Promise.allSettled(
        Object.entries(clips).map(async ([name, [ext]]) => {
          if (bank.has(name)) return;
          const res = await fetch("/audio/" + name + "." + ext);
          if (!res.ok) return;
          const data = await res.arrayBuffer();
          bank.set(name, await context.decodeAudioData(data));
          if (name === "wind") updateWind();
        }),
      ).finally(() => {
        loading = null;
      });
    }
    return loading;
  } catch {
    // The user's browser may disallow audio entirely.
  }
}

function updateVolume() {
  if (!main) return;
  const audible = !muted && !document.hidden;
  main.gain.setTargetAtTime(audible ? 0.85 : 0, context.currentTime, 0.008);
  updateWind();
}

export function setMuted(value) {
  muted = Boolean(value);
  if (!muted) unlock();
  updateVolume();
}

export function sound(name, rate = 1, gain = 1, pan = 0) {
  if (!main || muted || document.hidden || context.state !== "running") return;
  if (name === "shot") {
    take = (take % 3) + 1;
    name = "shot" + take;
    if (!bank.has(name)) name = "shot1";
  }
  const buffer = bank.get(name);
  if (!buffer || name === "wind") return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const level = context.createGain();
  level.gain.value = clips[name][1] * gain;
  source.playbackRate.value = rate;
  source.connect(level);
  if (pan && context.createStereoPanner) {
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    level.connect(stereo).connect(main);
  } else level.connect(main);
  source.start();
}

export function wind(level) {
  const next = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  if (next === intensity) return;
  intensity = next;
  updateWind();
}

function updateWind() {
  if (!main || !bank.has("wind")) return;
  const volume = muted || document.hidden ? 0 : intensity * clips.wind[1];
  if (volume && !gust) {
    gustLevel = context.createGain();
    gustLevel.gain.value = 0;
    gustLevel.connect(main);
    gust = context.createBufferSource();
    gust.buffer = bank.get("wind");
    gust.loop = true;
    // Matching half-second handles keep MP3 padding outside the loop.
    gust.loopStart = 0.5;
    gust.loopEnd = 13.5;
    gust.connect(gustLevel);
    gust.start(0, 0.5);
  }
  if (!gust) return;
  gustLevel.gain.setTargetAtTime(volume, context.currentTime, 0.12);
  if (!volume) {
    gust.stop(context.currentTime + 0.6);
    gust = null;
  }
}
