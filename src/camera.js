import { prefs } from "./preferences.js";
export class Camera {
  constructor(video, count = 2) {
    this.count = count;
    this.video = video;
    this.reset();
  }
  reset() {
    this.poses = [];
    this.mask = null;
    this.layer = null;
    this.at = -Infinity;
    this.received = -Infinity;
    this.busy = false;
    this.last = -Infinity;
    this.lastVideo = -1;
  }
  async open(front = false) {
    this.front = front;
    if (!window.isSecureContext)
      throw Error(
        "Camera needs HTTPS. Open the secure link in Safari or Chrome.",
      );
    if (!navigator.mediaDevices?.getUserMedia)
      throw Error(
        "Camera unavailable. Open in Safari or Chrome, or use the range.",
      );
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: front ? "user" : "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
      if (this.stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      const [track] = stream.getVideoTracks();
      this.mirror =
        (track.getSettings().facingMode || (front ? "user" : "environment")) ===
        "user";
      this.video.style.setProperty("--mirror", this.mirror ? -1 : 1);
      await this.video.play();
      this.reset();
    } catch (e) {
      if (e.name === "NotAllowedError")
        throw Error("Allow camera access in site settings, then retry.");
      if (e.name === "NotFoundError")
        throw Error("No camera found. Try a phone or play the range.");
      throw Error(
        "Could not start the camera. Close other camera apps and retry.",
      );
    }
  }
  async load() {
    if (typeof OffscreenCanvas !== "undefined" && window.createImageBitmap) {
      try {
        await new Promise((resolve, reject) => {
          const worker = (this.worker = new Worker(
            new URL("./pose-worker.js", import.meta.url),
            { type: "classic" },
          ));
          const timeout = setTimeout(
            () => reject(Error("Detector timeout")),
            30000,
          );
          this.abort = () => {
            clearTimeout(timeout);
            reject(Error("Cancelled"));
          };
          worker.onerror = (e) => {
            e.preventDefault();
            clearTimeout(timeout);
            reject(Error(e.message));
          };
          worker.onmessage = ({ data }) => {
            clearTimeout(timeout);
            if (data.error) reject(Error(data.error));
            if (data.ready) resolve();
          };
          this.canMask = !prefs.low && this.count === 2;
          worker.postMessage({ silhouette: this.canMask, count: this.count });
        });
        this.worker.onmessage = ({ data }) => {
          if (data.error) {
            this.fallback().catch(() => {});
            return;
          }
          this.receive(data.landmarks, data.time, data.mask);
        };
        this.worker.onerror = () => this.fallback().catch(() => {});
        return;
      } catch (e) {
        if (this.stopped) return;
        console.warn("Using main-thread detector.", e);
      }
    }
    await this.fallback();
  }
  async fallback() {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
    if (this.stopped) return;
    try {
      const { loadDetector } = await import("./vision.js");
      this.detector = await loadDetector(false, this.count);
      if (this.stopped) this.detector.close();
    } catch (e) {
      console.warn(e);
      this.failure = "Tracking unavailable. Check your connection and retry.";
      throw Error(this.failure);
    }
  }
  receive(poses, time, mask) {
    this.mask = mask;
    this.poses = poses;
    this.at = time;
    this.received = performance.now();
    this.busy = false;
  }
  fresh(now) {
    // Bound the lifetime of a result from both capture and delivery. A loaded
    // phone should not lose every detection while the next frame is in flight.
    return (
      now - this.at < 900 &&
      now - this.received < 430 &&
      !this.video.paused &&
      this.stream?.getVideoTracks()[0]?.readyState === "live"
    );
  }
  async sample(now, thermal = false) {
    const v = this.video;
    if (
      this.stopped ||
      this.busy ||
      v.readyState < 2 ||
      now - this.last < (this.worker ? 60 : 95) ||
      this.lastVideo === v.currentTime
    )
      return;
    this.busy = true;
    this.last = now;
    this.lastVideo = v.currentTime;
    try {
      if (this.worker) {
        const ratio = Math.min(1, 512 / Math.max(v.videoWidth, v.videoHeight));
        const frame = await createImageBitmap(v, {
          resizeWidth: Math.round(v.videoWidth * ratio),
          resizeHeight: Math.round(v.videoHeight * ratio),
          resizeQuality: "low",
        });
        if (!this.worker || this.stopped) {
          frame.close();
          return;
        }
        this.worker.postMessage(
          { frame, time: now, thermal: thermal && this.canMask && !prefs.low },
          [frame],
        );
      } else if (this.detector) {
        this.receive(this.detector.detectForVideo(v, now).landmarks, now);
      } else this.busy = false;
    } catch (e) {
      this.busy = false;
      if (this.worker) await this.fallback().catch(() => {});
      else this.failure = "Tracking interrupted. Please reconnect your camera.";
    }
  }
  shutdown() {
    this.stopped = true;
    this.abort?.();
    this.worker?.terminate();
    this.worker = null;
    this.detector?.close();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.video.srcObject === this.stream) this.video.srcObject = null;
    this.reset();
  }
}
