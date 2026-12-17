import { loadDetector } from "./vision.js";
let detector;
self.onmessage = async ({ data }) => {
  try {
    if (!data.frame) {
      detector = await loadDetector();
      self.postMessage({ ready: true });
      return;
    }
    const { frame, time } = data;
    const { landmarks } = detector.detectForVideo(frame, time);
    self.postMessage({ landmarks, time });
  } catch (e) {
    self.postMessage({ error: String(e) });
  } finally {
    data.frame?.close();
  }
};
