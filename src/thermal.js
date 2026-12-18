// A game effect, not a temperature reading. Alpha is the foreground
// probability from the same inference as the local shoulder / hip points.
export function paintBody(c, cam, w, h, zoom, pose, thermal = false) {
  const mask = cam.mask;
  if (!mask) return false;
  const { width, height, alpha } = mask;
  const scale =
    Math.max(w / cam.video.videoWidth, h / cam.video.videoHeight) * zoom;
  const dw = cam.video.videoWidth * scale,
    dh = cam.video.videoHeight * scale;
  if (!mask.canvas || mask.thermal !== thermal) {
    mask.thermal = thermal;
    const canvas = (cam.layer ??= document.createElement("canvas"));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const layer = canvas.getContext("2d");
    if (cam.pixels?.width !== width || cam.pixels.height !== height)
      cam.pixels = layer.createImageData(width, height);
    const map = cam.pixels;
    const pixels = map.data;
    if (!thermal) {
      for (let i = 0, j = 0; i < alpha.length; i++, j += 4) {
        pixels[j] = 255;
        pixels[j + 1] = 19;
        pixels[j + 2] = 44;
        pixels[j + 3] = alpha[i] * 0.43;
      }
    } else {
      pixels.fill(0);
      const shoulder = cam.poses[0][11],
        other = cam.poses[0][12];
      const centerX = (width * (shoulder.x + other.x)) / 2;
      const length = Math.max(15, ((pose.bottom - pose.top) / dh) * height);
      const centerY = (height * (shoulder.y + other.y)) / 2 + length * 0.29;
      const radial = 0.74 / (length * length);
      for (let y = 0, i = 0; y < height; y++) {
        const dy = (y - centerY) * 0.66;
        for (let x = 0; x < width; x++, i++) {
          const prob = alpha[i];
          if (!prob) continue;
          const dx = x - centerX;
          const warm = Math.max(0, 1 - (dx * dx + dy * dy) * radial);
          const j = i * 4;
          pixels[j] = 255;
          pixels[j + 1] = 38 + warm * 162 + (255 - prob) * 0.34;
          pixels[j + 2] = 18 + warm * 49;
          pixels[j + 3] = prob * (y % 4 === 0 ? 0.71 : 0.89);
        }
      }
    }
    layer.putImageData(map, 0, 0);
    mask.canvas = canvas;
  }
  c.save();
  c.translate(w / 2, h / 2);
  if (cam.mirror) c.scale(-1, 1);
  c.drawImage(mask.canvas, -dw * 0.5, -dh * 0.5, dw, dh);
  c.restore();
  return true;
}
