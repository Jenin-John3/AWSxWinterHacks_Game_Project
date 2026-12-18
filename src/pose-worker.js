import { loadDetector } from "./vision.js";
let detector;
self.onmessage = async ({ data }) => {
  try {
    if (!data.frame) {
      detector = await loadDetector(data.silhouette, data.count);
      self.postMessage({ ready: true });
      return;
    }
    const { frame, time, silhouette } = data;
    // The callback owns its WASM memory. Copy only the small display mask
    // when tracking one subject. Never copy the camera image back.
    detector.detectForVideo(frame, time, ({ landmarks, segmentationMasks }) => {
      const mask =
        silhouette && landmarks.length === 1 && segmentationMasks?.[0];
      if (!mask) {
        self.postMessage({ landmarks, time });
        return;
      }
      const { width, height } = mask;
      const raw = mask.getAsFloat32Array(),
        alpha = new Uint8ClampedArray(raw.length);
      for (let i = 0; i < raw.length; i++) alpha[i] = (raw[i] - 0.18) * 362;
      self.postMessage({ landmarks, time, mask: { width, height, alpha } }, [
        alpha.buffer,
      ]);
    });
  } catch (e) {
    self.postMessage({ error: String(e) });
  } finally {
    data.frame?.close();
  }
};
